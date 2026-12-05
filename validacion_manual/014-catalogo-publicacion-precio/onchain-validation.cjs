// On-chain smoke validation for domain S-02 (catalog: publish, price, remove).
// Specs: specs/002-catalogo (inverse) / specs/014-catalogo-publicacion-precio
// (target). The checks cover P6, P8 and P10 (and A-03) on a FRESH Marketplace:
// global uniqueness, permanent first-registrant ownership, republish, removal
// guarded by open purchases, and retired datasets not purchasable.
//
// Usage:
//   node onchain-validation.cjs [RPC_URL]
//   VAL_RPC=http://127.0.0.1:8546 node onchain-validation.cjs
//
// Intended for the local demo network (Hardhat node, chain 31337) with the
// public test mnemonic. Demo only - never with real funds.
//
// Run `npm run compile` in blockchain/ first so the artifact matches the
// contract. Prefer a separate node/port (e.g. 8546): the script jumps the node
// clock 5 days forward for the recovered-purchase case.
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

const PERIOD = 5 * 24 * 60 * 60;
const PRICE = ethers.parseEther("1");
const NEW_PRICE = ethers.parseEther("0.5");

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
  const [deployer, sellerA, sellerB, buyer] = [
    wallet(0).connect(provider),
    wallet(1).connect(provider),
    wallet(2).connect(provider),
    wallet(3).connect(provider),
  ];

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

  async function sendAt(contract, method, timestamp, args = [], overrides = {}) {
    await setNextTimestamp(timestamp);
    const address = contract.runner.address;
    const nonce = await peekNonce(address);
    const tx = await method(...args, { ...overrides, nonce });
    nextNonce(address, nonce);
    return tx.wait();
  }

  async function revertsAt(contract, method, timestamp, args = [], overrides = {}) {
    await setNextTimestamp(timestamp);
    const address = contract.runner.address;
    const nonce = await peekNonce(address);
    let tx;
    try {
      tx = await method(...args, { ...overrides, nonce, gasLimit: 1500000 });
    } catch (e) {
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
      return false;
    } catch (e) {
      return true;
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
  const cA = as(sellerA);
  const cB = as(sellerB);
  const cBuyer = as(buyer);

  const latest = await provider.getBlock("latest");
  const wallClock = Math.floor(Date.now() / 1000);
  const base = Math.max(latest.timestamp, wallClock) + 60;
  console.log(`Base timestamp ${base}`);

  const X = `0x${"c1".repeat(32)}`;
  const Y = `0x${"c2".repeat(32)}`;

  await must(cA, cA.requestDataOwnerStatus, base + 10);
  await must(cB, cB.requestDataOwnerStatus, base + 11);
  await must(cOwner, cOwner.addDataOwnerStatus, base + 12, [sellerA.address]);
  await must(cOwner, cOwner.addDataOwnerStatus, base + 13, [sellerB.address]);

  await must(cA, cA.registerDataset, base + 20, [X, PRICE]);

  report(
    "P8: a second seller CANNOT register an existing id",
    await revertsAt(cB, cB.registerDataset, base + 21, [X, PRICE])
  );

  report(
    "P8: first registrant owns the id and the dataset is active",
    (await cOwner.getDatasetOwner(X)).toLowerCase() ===
      sellerA.address.toLowerCase() &&
      (await cOwner.isDatasetActive(X)) === true
  );

  report(
    "P8: seller history contains the id exactly once",
    (await cOwner.getOwnerDatasetsHistoryCount(sellerA.address)).toString() ===
      "1" &&
      (await cOwner.getOwnerDatasetsHistory(sellerA.address))[0] === X
  );

  // Open purchase: P10 must block removal.
  await must(cBuyer, cBuyer.purchaseDataset, base + 30, [X, sellerA.address], {
    value: PRICE,
  });
  report(
    "P10: an open purchase is counted",
    (await cOwner.getDatasetOpenPurchases(X)).toString() === "1"
  );
  report(
    "P10: removal with an open purchase REVERTS",
    await revertsAt(cA, cA.removeDataset, base + 31, [X])
  );

  // Close the purchase through gate 1: the seller delivers (password) and
  // the buyer allows immediate withdrawal; the seller withdraws and the open
  // purchase counter drops to 0.
  await must(cA, cA.passwordUpload, base + 38, [
    buyer.address,
    X,
    "IV=",
    "key=",
  ]);
  await must(cBuyer, cBuyer.allowWithdrawal, base + 40, [X]);
  await must(cA, cA.withdrawTransactionBalance, base + 41, [buyer.address, X]);
  report(
    "P10: a closed purchase no longer blocks removal",
    (await cOwner.getDatasetOpenPurchases(X)).toString() === "0" &&
      (await ok(cA, cA.removeDataset, base + 42, [X]))
  );

  report(
    "P6/A-03: the retired dataset is inactive and priced at zero",
    (await cOwner.isDatasetActive(X)) === false &&
      (await cOwner.getDatasetPrice(X)).toString() === "0"
  );
  report(
    "P8: removal keeps the permanent owner and the history",
    (await cOwner.getDatasetOwner(X)).toLowerCase() ===
      sellerA.address.toLowerCase() &&
      (await cOwner.getOwnerDatasetsHistoryCount(sellerA.address)).toString() ===
        "1"
  );
  report(
    "P6/A-03: purchasing a retired dataset REVERTS",
    await revertsAt(cBuyer, cBuyer.purchaseDataset, base + 50, [
      X,
      sellerA.address,
    ], { value: PRICE })
  );
  report(
    "P6: updating the price of a retired dataset REVERTS",
    await revertsAt(cA, cA.updateDatasetPrice, base + 51, [X, NEW_PRICE])
  );
  report(
    "P8: another seller still CANNOT reuse the retired id",
    await revertsAt(cB, cB.registerDataset, base + 52, [X, PRICE])
  );

  report(
    "P8: the first registrant republishes and the history does not duplicate",
    (await ok(cA, cA.registerDataset, base + 60, [X, NEW_PRICE])) &&
      (await cOwner.isDatasetActive(X)) === true &&
      (await cOwner.getDatasetPrice(X)).toString() === NEW_PRICE.toString() &&
      (await cOwner.getOwnerDatasetsHistoryCount(sellerA.address)).toString() ===
        "1"
  );

  // P10: a recovered purchase (5-day window) no longer blocks removal.
  await must(cA, cA.registerDataset, base + 70, [Y, PRICE]);
  await must(cBuyer, cBuyer.purchaseDataset, base + 71, [Y, sellerA.address], {
    value: PRICE,
  });
  const recoveryAt = base + 71 + PERIOD + 1;
  report(
    "P10: a recovered purchase closes the operation",
    (await ok(cBuyer, cBuyer.recoverTransactionBalance, recoveryAt, [
      sellerA.address,
      Y,
    ])) &&
      (await cOwner.getDatasetOpenPurchases(Y)).toString() === "0"
  );
  report(
    "P10: removal after recovery SUCCEEDS",
    await ok(cA, cA.removeDataset, recoveryAt + 1, [Y])
  );

  console.log(`S-02 smoke finished: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

main().catch((e) => {
  console.error("ERROR:", e.message);
  process.exit(1);
});
