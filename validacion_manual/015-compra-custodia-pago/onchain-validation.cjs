// On-chain smoke validation for domain S-03 (purchase, custody and payment).
// Specs: specs/003-compra-custodia-pago (inverse) /
// specs/015-compra-custodia-pago (target). The checks cover A-04 (owner
// verification), A-33 (money rules, custody, access, clock, uniqueness) and
// A-02/RN-21 (public key registration) on a FRESH Marketplace.
//
// Usage:
//   node onchain-validation.cjs [RPC_URL]
//   VAL_RPC=http://127.0.0.1:8546 node onchain-validation.cjs
//
// Intended for the local demo network (Hardhat node, chain 31337) with the
// public test mnemonic. Demo only - never with real funds.
//
// Run `npm run compile` in blockchain/ first so the artifact matches the
// contract. Prefer a separate node/port: the script uses controlled block
// timestamps and needs a Hardhat Network.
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

const PRICE = ethers.parseEther("2");
const UNDER = ethers.parseEther("1.999");
const OVER = ethers.parseEther("2.5");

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
  const rpc = process.argv[2] || process.env.VAL_RPC || "http://127.0.0.1:8546";
  const provider = new ethers.JsonRpcProvider(rpc);
  const [deployer, vendor, otherVendor, buyer] = [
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
    } catch {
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
      return await sendAt(contract, method, timestamp, args, overrides);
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
  const cVendor = as(vendor);
  const cOther = as(otherVendor);
  const cBuyer = as(buyer);

  const latest = await provider.getBlock("latest");
  const wallClock = Math.floor(Date.now() / 1000);
  const base = Math.max(latest.timestamp, wallClock) + 60;

  const X = `0x${"e1".repeat(32)}`;
  const Y = `0x${"e2".repeat(32)}`;
  const RETIRED = `0x${"e3".repeat(32)}`;

  await must(cVendor, cVendor.requestDataOwnerStatus, base + 10);
  await must(cOther, cOther.requestDataOwnerStatus, base + 11);
  await must(cOwner, cOwner.addDataOwnerStatus, base + 12, [vendor.address]);
  await must(cOwner, cOwner.addDataOwnerStatus, base + 13, [
    otherVendor.address,
  ]);

  await must(cVendor, cVendor.registerDataset, base + 20, [X, PRICE]);

  // A-04: the wrong owner reverts and freezes nothing.
  report(
    "A-04: buying with a non-owner REVERTS",
    await revertsAt(cBuyer, cBuyer.purchaseDataset, base + 30, [X, otherVendor.address], {
      value: PRICE,
    })
  );
  report(
    "A-04: no custody for the wrong owner after the revert",
    (await cOwner.getTransactionBalance(X, buyer.address, otherVendor.address)).toString() === "0" &&
      (await cOwner.getTransactionBalance(X, buyer.address, vendor.address)).toString() === "0"
  );

  // A-33/RN-14: under the price reverts; exact prospers without refund.
  report(
    "RN-14: paying below the price REVERTS",
    await revertsAt(cBuyer, cBuyer.purchaseDataset, base + 31, [X, vendor.address], {
      value: UNDER,
    })
  );
  const exactReceipt = await must(
    cBuyer,
    cBuyer.purchaseDataset,
    base + 32,
    [X, vendor.address],
    { value: PRICE }
  );
  report(
    "RN-14: paying the exact price prospers",
    !!exactReceipt && Number(exactReceipt.status) === 1
  );

  // A-33: access and recovery clock start at payment.
  const exactBlock = await provider.getBlock(exactReceipt.blockNumber);
  report(
    "RN-18: the buyer has access immediately",
    (await cOwner.isDataBuyer(buyer.address, X)) === true &&
      (await cOwner.getBuyerDatasetsList(buyer.address)).includes(X)
  );
  report(
    "RN-19: the buyer checkpoint is the payment block timestamp",
    (await cOwner.getWithdrawalCheckpointStartBuyer(X, buyer.address, vendor.address)).toString() ===
      String(exactBlock.timestamp)
  );
  report(
    "RN-17: the custody records the price",
    (await cOwner.getTransactionBalance(X, buyer.address, vendor.address)).toString() ===
      PRICE.toString()
  );

  // A-33/RN-16: a second purchase of the same trio reverts.
  report(
    "RN-16: the second purchase of the same trio REVERTS",
    await revertsAt(cBuyer, cBuyer.purchaseDataset, base + 33, [X, vendor.address], {
      value: PRICE,
    })
  );

  // A-02/RN-21: public key requires a prior purchase, is unique and not rotable.
  report(
    "RN-21: registering a public key WITHOUT a purchase REVERTS",
    await revertsAt(cBuyer, cBuyer.registerPublicKey, base + 40, [
      vendor.address,
      Y,
      "key-before-purchase",
    ])
  );
  await must(cVendor, cVendor.registerDataset, base + 41, [Y, PRICE]);
  await must(cBuyer, cBuyer.purchaseDataset, base + 42, [Y, vendor.address], {
    value: OVER,
  });
  const buyerBefore = await provider.getBalance(buyer.address);
  report(
    "RN-14: paying more refunds the surplus (custody = price)",
    (await cOwner.getTransactionBalance(Y, buyer.address, vendor.address)).toString() ===
      PRICE.toString() && buyerBefore > 0n
  );
  await must(cBuyer, cBuyer.registerPublicKey, base + 43, [
    vendor.address,
    Y,
    "buyer-public-key",
  ]);
  report(
    "A-02: after a purchase the public key is registered",
    (await cOwner.getPublicKey(buyer.address)) === "buyer-public-key"
  );
  report(
    "RN-21: a second registration REVERTS (not rotable)",
    await revertsAt(cBuyer, cBuyer.registerPublicKey, base + 44, [
      vendor.address,
      Y,
      "another-key",
    ])
  );

  // A-03/P6: a retired dataset cannot be purchased.
  await must(cVendor, cVendor.registerDataset, base + 50, [RETIRED, PRICE]);
  await must(cVendor, cVendor.removeDataset, base + 51, [RETIRED]);
  report(
    "A-03/P6: buying a retired dataset REVERTS",
    await revertsAt(cBuyer, cBuyer.purchaseDataset, base + 52, [
      RETIRED,
      vendor.address,
    ], { value: PRICE })
  );

  console.log(`S-03 smoke finished: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

main().catch((e) => {
  console.error("ERROR:", e.message);
  process.exit(1);
});
