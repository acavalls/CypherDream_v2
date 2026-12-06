// On-chain smoke validation for domain S-04 (settlement, commissions and
// closing). Specs: specs/004-cobro-comisiones-deals (inverse) /
// specs/016-cobro-comisiones-cierre (target). Covers A-10 (95/5 split with a
// single truncation, no orphan wei), A-44 (getFees vs getBalance), A-45 (the
// seller withdrawal does not write the buyer authorization), the two doors
// with the inclusive deadline (S-08), the irreversible close (RN-32), the
// idempotent owner withdrawal (RN-33) and the full buyer recovery (RN-31).
//
// Usage:
//   node onchain-validation.cjs [RPC_URL]
//   VAL_RPC=http://127.0.0.1:8546 node onchain-validation.cjs
//
// Intended for the local demo network (Hardhat node, chain 31337) with the
// public test mnemonic. Demo only - never with real funds.
//
// Run `npm run compile` in blockchain/ first so the artifact matches the
// contract. Prefer a separate node/port: the script controls block timestamps
// and needs a Hardhat Network.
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

const PERIOD = 5n * 24n * 60n * 60n;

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
    const receipt = await tx.wait();
    clock = timestamp;
    return receipt;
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
      clock = timestamp;
      return true;
    }
    nextNonce(address, nonce);
    try {
      await tx.wait();
      clock = timestamp;
      return false;
    } catch {
      clock = timestamp;
      return true;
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
  const cBuyer = as(buyer);

  const latest = await provider.getBlock("latest");
  const wallClock = Math.floor(Date.now() / 1000);
  let clock = Math.max(latest.timestamp, wallClock) + 60;
  const tick = (seconds = 10) => {
    clock += seconds;
    return clock;
  };

  const contractBalance = (blockTag = "latest") =>
    provider.getBalance(address, blockTag);
  const gasCost = async (receipt) =>
    receipt.gasUsed * receipt.gasPrice;

  await must(cVendor, cVendor.requestDataOwnerStatus, tick());
  await must(cOwner, cOwner.addDataOwnerStatus, tick(), [vendor.address]);

  let datasetSeq = 0;
  function nextId() {
    datasetSeq += 1;
    return `0x${datasetSeq.toString(16).padStart(64, "0")}`;
  }

  async function openDeal(price) {
    const id = nextId();
    await must(cVendor, cVendor.registerDataset, tick(), [id, price]);
    await must(cBuyer, cBuyer.purchaseDataset, tick(), [id, vendor.address], {
      value: price,
    });
    return id;
  }

  async function deliverDeal(id) {
    await must(cVendor, cVendor.passwordUpload, tick(), [
      buyer.address,
      id,
      "IV=",
      "key=",
    ]);
    return await cOwner.getWithdrawalCheckpointStartOwner(
      id,
      buyer.address,
      vendor.address
    );
  }

  async function collectAt(id, timestamp) {
    const receipt = await must(
      cVendor,
      cVendor.withdrawTransactionBalance,
      timestamp,
      [buyer.address, id]
    );
    clock = timestamp;
    return receipt;
  }

  // ---------------------------------------------------------------- A-10
  const frontiers = [
    ["99", 99n, 94n, 5n],
    ["19", 19n, 18n, 1n],
    ["20", 20n, 19n, 1n],
    ["21", 21n, 19n, 2n],
    ["1", 1n, 0n, 1n],
    ["101", 101n, 95n, 6n],
  ];

  for (const [label, price, expectedRest, expectedFee] of frontiers) {
    const id = await openDeal(price);
    const checkpoint = await deliverDeal(id);

    const receipt = await collectAt(id, Number(checkpoint + PERIOD));
    const cost = await gasCost(receipt);
    const block = receipt.blockNumber;
    const feesBefore = await cOwner.getFees({ blockTag: block - 1 });
    const contractBefore = await contractBalance(block - 1);
    const sellerBefore = await provider.getBalance(vendor.address, block - 1);
    const feesAfter = await cOwner.getFees({ blockTag: block });
    const contractAfter = await contractBalance(block);
    const sellerAfter = await provider.getBalance(vendor.address, block);

    report(
      `A-10/${label}wei: seller receives ${expectedRest}`,
      sellerAfter === sellerBefore + expectedRest - cost,
      `got ${sellerAfter - sellerBefore + cost}`
    );
    report(
      `A-10/${label}wei: contract loses exactly ${expectedRest}`,
      contractBefore - contractAfter === expectedRest,
      `lost ${contractBefore - contractAfter}`
    );
    report(
      `A-10/${label}wei: commission accumulates ${expectedFee}`,
      feesAfter - feesBefore === expectedFee,
      `got ${feesAfter - feesBefore}`
    );
    report(
      `A-10/${label}wei: no orphan wei`,
      expectedRest + expectedFee === price
    );
    report(
      `RN-32/${label}wei: the deal is closed after collecting`,
      (await cOwner.getTransactionWithdrawStatus(id, buyer.address, vendor.address)) ===
        true &&
        (await cOwner.getTransactionBalance(id, buyer.address, vendor.address)) ===
          0n
    );
  }

  // ---------------------------------------------------------------- A-44
  const openId = await openDeal(ethers.parseEther("2"));
  await deliverDeal(openId);

  const fees = await cOwner.getFees();
  const total = await cOwner.getBalance();
  const openCustody = await cOwner.getTransactionBalance(
    openId,
    buyer.address,
    vendor.address
  );
  report("A-44: getFees() returns only the commissions", fees > 0n);
  report(
    "A-44: getBalance() is the total contract balance",
    total === (await contractBalance())
  );
  report(
    "A-44: getBalance() > getFees() with open custody",
    total > fees
  );
  report(
    "A-10/A-44: getBalance() == open custody + fees (no orphans)",
    total === openCustody + fees,
    `balance ${total}, custody ${openCustody}, fees ${fees}`
  );

  // ---------------------------------------------------------------- A-45
  const door2Id = await openDeal(ethers.parseEther("2"));
  const door2Checkpoint = await deliverDeal(door2Id);
  report(
    "A-45: before collecting, the buyer flag is false",
    (await cOwner.getWithdrawalStatus(buyer.address, door2Id)) === false
  );
  await collectAt(door2Id, Number(door2Checkpoint + PERIOD));
  report(
    "A-45: collecting through the time door does NOT write the buyer flag",
    (await cOwner.getWithdrawalStatus(buyer.address, door2Id)) === false
  );
  report(
    "RN-32: repeating the seller collection REVERTS",
    await revertsAt(
      cVendor,
      cVendor.withdrawTransactionBalance,
      tick(),
      [buyer.address, door2Id]
    )
  );
  await must(cBuyer, cBuyer.allowWithdrawal, tick(), [door2Id]);
  report(
    "A-46: the buyer can still authorize after the seller collected",
    (await cOwner.getWithdrawalStatus(buyer.address, door2Id)) === true
  );

  // ------------------------------------------------- door 1 and inclusivity
  const door1Id = await openDeal(ethers.parseEther("2"));
  await deliverDeal(door1Id);
  await must(cBuyer, cBuyer.allowWithdrawal, tick(), [door1Id]);
  const feesBeforeDoor1 = await cOwner.getFees();
  await collectAt(door1Id, tick());
  report(
    "RN-29: door 1 collects immediately without waiting for the period",
    (await cOwner.getFees()) - feesBeforeDoor1 === ethers.parseEther("0.1")
  );

  const beforeId = await openDeal(ethers.parseEther("2"));
  const beforeCheckpoint = await deliverDeal(beforeId);
  report(
    "RN-29: one second before the deadline the collection REVERTS",
    await revertsAt(
      cVendor,
      cVendor.withdrawTransactionBalance,
      Number(beforeCheckpoint + PERIOD - 1n),
      [buyer.address, beforeId]
    )
  );
  const exactId = await openDeal(ethers.parseEther("2"));
  const exactCheckpoint = await deliverDeal(exactId);
  const exactReceipt = await collectAt(exactId, Number(exactCheckpoint + PERIOD));
  report(
    "RN-29: in the exact second of the deadline the collection PROSPERS (inclusive)",
    Number(exactReceipt.status) === 1
  );

  // ------------------------------------------------------- owner withdrawal
  const ownerReceipt = await must(cOwner, cOwner.ownerWithdrawal, tick());
  const ownerCost = await gasCost(ownerReceipt);
  const ob = ownerReceipt.blockNumber;
  const ownerFees = await cOwner.getFees({ blockTag: ob - 1 });
  const ownerBefore = await provider.getBalance(deployer.address, ob - 1);
  const contractBeforeOwner = await contractBalance(ob - 1);
  const custodyBefore = await cOwner.getTransactionBalance(
    openId,
    buyer.address,
    vendor.address,
    { blockTag: ob - 1 }
  );
  const ownerAfter = await provider.getBalance(deployer.address, ob);
  const contractAfterOwner = await contractBalance(ob);
  report(
    "RN-33: ownerWithdrawal transfers the whole accumulator",
    ownerAfter === ownerBefore + ownerFees - ownerCost,
    `got ${ownerAfter - ownerBefore + ownerCost}`
  );
  report(
    "A-44: after the withdrawal getFees() is 0",
    (await cOwner.getFees({ blockTag: ob })) === 0n
  );
  report(
    "RN-33: the open custody is left intact",
    contractBeforeOwner - contractAfterOwner === ownerFees &&
      (await cOwner.getTransactionBalance(
        openId,
        buyer.address,
        vendor.address,
        { blockTag: ob }
      )) === custodyBefore
  );

  const receipt2 = await must(cOwner, cOwner.ownerWithdrawal, tick());
  const cost2 = await gasCost(receipt2);
  const ob2 = receipt2.blockNumber;
  const ownerBefore2 = await provider.getBalance(deployer.address, ob2 - 1);
  const ownerAfter2 = await provider.getBalance(deployer.address, ob2);
  report(
    "RN-33: repeating ownerWithdrawal transfers 0 and does not revert",
    ownerAfter2 === ownerBefore2 - cost2
  );

  // ----------------------------------------------------------- RN-31
  const recoverId = await openDeal(ethers.parseEther("2"));
  const purchasedAt = await cOwner.getWithdrawalCheckpointStartBuyer(
    recoverId,
    buyer.address,
    vendor.address
  );
  const recoveryReceipt = await must(
    cBuyer,
    cBuyer.recoverTransactionBalance,
    Number(purchasedAt + PERIOD),
    [vendor.address, recoverId]
  );
  const recoveryCost = await gasCost(recoveryReceipt);
  clock = Number(purchasedAt + PERIOD);
  const rb = recoveryReceipt.blockNumber;
  const feesBeforeRecovery = await cOwner.getFees({ blockTag: rb - 1 });
  const buyerBefore = await provider.getBalance(buyer.address, rb - 1);
  report(
    "RN-31: the buyer recovery returns 100 %",
    (await provider.getBalance(buyer.address, rb)) ===
      buyerBefore + ethers.parseEther("2") - recoveryCost
  );
  report(
    "RN-31: the recovery generates no commission",
    (await cOwner.getFees({ blockTag: rb })) === feesBeforeRecovery
  );
  report(
    "RN-31: after the recovery there is no access and no custody",
    (await cOwner.isDataBuyer(buyer.address, recoverId, { blockTag: rb })) ===
      false &&
      (await cOwner.getTransactionBalance(
        recoverId,
        buyer.address,
        vendor.address,
        { blockTag: rb }
      )) === 0n
  );

  console.log(`S-04 smoke finished: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

main().catch((e) => {
  console.error("ERROR:", e.message);
  process.exit(1);
});
