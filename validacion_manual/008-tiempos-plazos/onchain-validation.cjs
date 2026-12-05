// On-chain smoke validation for domain S-08 (timings and deadlines).
// Specs: specs/008-tiempos-plazos (inverse) /
// specs/013-tiempos-plazos (target). The 8 checks cover the P1/P1b
// period (5 days) and the P11 inclusive frontier (>=) for both
// withdrawal gates.
//
// Deploys a FRESH Marketplace and controls block timestamps with
// evm_setNextBlockTimestamp, so the frontier is exercised at the exact
// second without waiting 5 days. It never touches the contract used by
// the UI demo.
//
// Usage:
//   node onchain-validation.cjs [RPC_URL]
//   VAL_RPC=http://127.0.0.1:8546 node onchain-validation.cjs
//
// Intended for the local demo network (Hardhat node, chain 31337) with
// the public test mnemonic "test test ... junk". Demo only - never with
// real funds.
//
// Run `npm run compile` in blockchain/ first so the artifact matches the
// contract. Prefer a separate node/port (e.g. 8546): the script jumps the
// node clock ~5 days forward and does not touch the UI demo contract.
const path = require("path");
const fs = require("fs");

const ROOT = path.join(__dirname, "..", "..");
const { ethers } = require(
  path.join(ROOT, "blockchain", "node_modules", "ethers")
);
const artifact = JSON.parse(
  fs.readFileSync(
    path.join(
      ROOT,
      "blockchain",
      "artifacts",
      "contracts",
      "Marketplace.sol",
      "Marketplace.json"
    ),
    "utf8"
  )
);

const MNEMONIC = "test test test test test test test test test test test junk";
const wallet = (i) =>
  ethers.HDNodeWallet.fromPhrase(MNEMONIC, "", `m/44'/60'/0'/0/${i}`);

const PERIOD = 5 * 24 * 60 * 60; // 432000 s
const PRICE = ethers.parseEther("2");

let passed = 0;
let failed = 0;
function report(id, ok, detail) {
  if (ok) {
    passed += 1;
    console.log(`ok - ${id}`);
  } else {
    failed += 1;
    console.log(`FAIL - ${id}${detail ? `: ${detail}` : ""}`);
  }
}

async function main() {
  const rpc = process.argv[2] || process.env.VAL_RPC || "http://127.0.0.1:8545";
  const provider = new ethers.JsonRpcProvider(rpc);
  const [deployer, seller, buyer] = [
    wallet(0).connect(provider),
    wallet(1).connect(provider),
    wallet(2).connect(provider),
  ];

  // ethers v6 reads the nonce with the "pending" tag, which Hardhat
  // automine can serve STALE right after a mined block. Nonces are
  // therefore tracked locally: read once per account and advance after
  // every broadcast. An expected revert that is mined still consumes its
  // nonce (see revertsAt), so the book advances there too.
  const nonceBook = new Map();
  async function peekNonce(address) {
    let n = nonceBook.get(address);
    if (n === undefined) {
      n = Number(await provider.getTransactionCount(address, "pending"));
      nonceBook.set(address, n);
    }
    return n;
  }
  function nextNonce(address, nonce) {
    nonceBook.set(address, nonce + 1);
  }

  async function setNextTimestamp(timestamp) {
    try {
      await provider.send("evm_setNextBlockTimestamp", [timestamp]);
    } catch (e) {
      throw new Error(
        `evm_setNextBlockTimestamp failed at ${timestamp} (Hardhat Network required): ${e.message}`
      );
    }
  }

  // Success path: estimates gas and mines at the requested timestamp.
  async function sendAt(contract, method, timestamp, args = [], overrides = {}) {
    await setNextTimestamp(timestamp);
    const address = contract.runner.address;
    const nonce = await peekNonce(address);
    const tx = await method(...args, { ...overrides, nonce });
    nextNonce(address, nonce);
    return tx.wait();
  }

  // Expected-revert path: a fixed gasLimit skips estimation so the tx is
  // mined at the requested timestamp and consumes the nonce.
  async function revertsAt(
    contract,
    method,
    timestamp,
    args = [],
    overrides = {}
  ) {
    await setNextTimestamp(timestamp);
    const address = contract.runner.address;
    const nonce = await peekNonce(address);
    let tx;
    try {
      tx = await method(...args, { ...overrides, nonce, gasLimit: 1500000 });
    } catch (e) {
      // Hardhat may return the revert error from eth_sendRawTransaction
      // after the tx has been mined; it still consumes the nonce.
      const txHash =
        e.info?.error?.data?.txHash ??
        e.info?.error?.txHash ??
        e.transactionHash;
      const message = [e.shortMessage, e.message, JSON.stringify(e.info ?? {})]
        .filter(Boolean)
        .join(" ");
      if (!txHash && !/revert/i.test(message)) throw e;
      nextNonce(address, nonce);
      return true;
    }
    nextNonce(address, nonce);
    try {
      await tx.wait();
      return false; // mined successfully: NOT a revert
    } catch (e) {
      return true; // reverted on-chain
    }
  }

  async function ok(contract, method, timestamp, args = [], overrides = {}) {
    try {
      await sendAt(contract, method, timestamp, args, overrides);
      return true;
    } catch (e) {
      console.log(`  (unexpected error: ${e.shortMessage || e.message})`);
      return false;
    }
  }

  async function must(contract, method, timestamp, args = [], overrides = {}) {
    try {
      await sendAt(contract, method, timestamp, args, overrides);
    } catch (e) {
      const name = method.fragment?.name ?? method.name ?? "method";
      throw new Error(`setup failed (${name}): ${e.shortMessage || e.message}`);
    }
  }

  const deployNonce = await peekNonce(deployer.address);
  const factory = new ethers.ContractFactory(
    artifact.abi,
    artifact.bytecode,
    deployer
  );
  const market = await factory.deploy({ nonce: deployNonce });
  await market.waitForDeployment();
  nextNonce(deployer.address, deployNonce);
  const address = await market.getAddress();
  console.log(`Fresh Marketplace at ${address} (rpc ${rpc})`);

  const as = (w) => new ethers.Contract(address, artifact.abi, w);
  const cOwner = as(deployer);
  const cSeller = as(seller);
  const cBuyer = as(buyer);

  const latest = await provider.getBlock("latest");
  const wallClock = Math.floor(Date.now() / 1000);
  // Leave a margin over the real clock: a reused node may report a stale
  // "latest" block (ethers caches tags) and Hardhat rejects timestamps
  // lower than the previous block.
  const base = Math.max(latest.timestamp, wallClock) + 60;
  console.log(`Base timestamp ${base}`);

  // Dataset ids: B* start the buyer recovery clock, A* the seller
  // withdrawal clock (only after delivery).
  const B1 = "0x" + "a1".repeat(32);
  const B2 = "0x" + "a2".repeat(32);
  const A1 = "0x" + "b1".repeat(32);
  const A2 = "0x" + "b2".repeat(32);
  const A3 = "0x" + "b3".repeat(32);

  // Check 1: the period is 5 days in both clocks.
  const period = await cOwner.getWithdrawalPeriod();
  report(
    "P1/P1b: getWithdrawalPeriod() == 432000 (5 days)",
    period.toString() === String(PERIOD),
    period.toString()
  );

  // Setup: seller approved; datasets registered.
  await must(cSeller, cSeller.requestDataOwnerStatus, base + 10);
  await must(cOwner, cOwner.addDataOwnerStatus, base + 11, [seller.address]);
  const ids = [B1, B2, A1, A2, A3];
  for (let i = 0; i < ids.length; i += 1) {
    await must(cSeller, cSeller.registerDataset, base + 12 + i, [
      ids[i],
      PRICE,
    ]);
  }

  // Withdrawal deals: purchase A1-A3 first, then deliver them. Delivery
  // starts the seller withdrawal clock (base+20 / base+21 / base+22).
  for (let i = 0; i < 3; i += 1) {
    const id = [A1, A2, A3][i];
    await must(cBuyer, cBuyer.purchaseDataset, base + 17 + i, [
      id,
      seller.address,
    ], { value: PRICE });
  }
  for (let i = 0; i < 3; i += 1) {
    const id = [A1, A2, A3][i];
    await must(cSeller, cSeller.passwordUpload, base + 20 + i, [
      buyer.address,
      id,
      "IV=",
      "key=",
    ]);
  }

  // Recovery deals: no delivery; purchase starts the buyer clock
  // (base+30 / base+31).
  await must(cBuyer, cBuyer.purchaseDataset, base + 30, [
    B1,
    seller.address,
  ], { value: PRICE });
  await must(cBuyer, cBuyer.purchaseDataset, base + 31, [
    B2,
    seller.address,
  ], { value: PRICE });

  // Check 2 (RN-29 unchanged): gate 1 lets the seller withdraw with no
  // wait. This also confirms the inclusive change did not break it.
  const allowOk = await ok(cBuyer, cBuyer.allowWithdrawal, base + 40, [A3]);
  const gateOk =
    allowOk &&
    (await ok(cSeller, cSeller.withdrawTransactionBalance, base + 41, [
      buyer.address,
      A3,
    ]));
  report("RN-29: gate 1 withdraws immediately (no 5-day wait)", gateOk);

  // Frontier windows are visited in INCREASING timestamp order: Hardhat
  // refuses to set a next block timestamp lower than the latest block.
  // Withdrawal clock: delivery at base+20 (A1) and base+21 (A2).

  // Checks 3-4 (P11): withdrawal boundary around delivery A1.
  report(
    "P11: withdraw 1 s before deadline REVERTS (A1)",
    await revertsAt(
      cSeller,
      cSeller.withdrawTransactionBalance,
      base + 20 + PERIOD - 1,
      [buyer.address, A1]
    )
  );
  report(
    "P11: withdraw exactly at deadline SUCCEEDS (A1, inclusive)",
    await ok(
      cSeller,
      cSeller.withdrawTransactionBalance,
      base + 20 + PERIOD,
      [buyer.address, A1]
    )
  );

  // Check 5 (P11): one second after the deadline also succeeds (A2).
  report(
    "P11: withdraw 1 s after deadline SUCCEEDS (A2)",
    await ok(
      cSeller,
      cSeller.withdrawTransactionBalance,
      base + 21 + PERIOD + 1,
      [buyer.address, A2]
    )
  );

  // Recovery clock: purchase at base+30 (B1) and base+31 (B2).

  // Checks 6-7 (P11): recovery boundary around purchase B1.
  report(
    "P11: recover 1 s before deadline REVERTS (B1)",
    await revertsAt(
      cBuyer,
      cBuyer.recoverTransactionBalance,
      base + 30 + PERIOD - 1,
      [seller.address, B1]
    )
  );
  report(
    "P11: recover exactly at deadline SUCCEEDS (B1, inclusive)",
    await ok(
      cBuyer,
      cBuyer.recoverTransactionBalance,
      base + 30 + PERIOD,
      [seller.address, B1]
    )
  );

  // Check 8 (P11): one second after the deadline also succeeds (B2).
  report(
    "P11: recover 1 s after deadline SUCCEEDS (B2)",
    await ok(
      cBuyer,
      cBuyer.recoverTransactionBalance,
      base + 31 + PERIOD + 1,
      [seller.address, B2]
    )
  );

  console.log(`S-08 smoke finished: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

main().catch((e) => {
  console.error("ERROR:", e.message);
  process.exit(1);
});
