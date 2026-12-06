// Seeds S-04 deal states on an ALREADY DEPLOYED Marketplace so the new client
// can be verified manually in the browser without waiting for S-05 (delivery,
// rejection and recovery as UI flows).
//
// It uses the Hardhat public test mnemonic (demo only, never real funds) and
// creates, on the contract given by argument/env:
//   A. delivered + authorized by the buyer  -> door 1 (immediate collection)
//   B. delivered, not authorized            -> door 2 (waiting for the period)
//   C. delivered + rejected by the buyer     -> not collectable
//   D. purchased, not delivered              -> pending delivery
//
// `--exact` seeds instead two delivered+authorized deals at 8.2 ETH and 2.05
// ETH, so the seller view shows exact ETH amounts (A-23) without the S-02
// publishing flow (which needs the index API).
//
// Usage:
//   MARKETPLACE_ADDRESS=0x... node seed-ui.cjs [RPC_URL]
//   node seed-ui.cjs http://127.0.0.1:8546 0x...
//   node seed-ui.cjs http://127.0.0.1:8546 0x... --advance
//   node seed-ui.cjs http://127.0.0.1:8546 0x... --exact
//
// `--advance` does not seed: it moves the Hardhat clock past the 5-day period
// and mines one block, so the waiting deal (B) becomes collectable by the time
// door. Run it after the basic seed when you want to exercise T2 "available".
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
const PRICE = ethers.parseEther("0.02");

const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const advance = process.argv.includes("--advance");
const exact = process.argv.includes("--exact");
const rpc = args[0] || process.env.VAL_RPC || "http://127.0.0.1:8546";
const address =
  args[1] || process.env.MARKETPLACE_ADDRESS || process.env.VITE_CONTRACT_ADDRESS;

if (!address || !/^0x[0-9a-fA-F]{40}$/.test(address)) {
  console.error(
    "Missing contract address. Pass it as the second argument or set MARKETPLACE_ADDRESS / VITE_CONTRACT_ADDRESS."
  );
  process.exit(1);
}

async function main() {
  const provider = new ethers.JsonRpcProvider(rpc);
  const [deployer, vendor, , buyer] = [
    wallet(0).connect(provider),
    wallet(1).connect(provider),
    wallet(2).connect(provider),
    wallet(3).connect(provider),
  ];

  const code = await provider.getCode(address);
  if (code === "0x") {
    throw new Error(`No contract code at ${address} on ${rpc}`);
  }

  const nonceBook = new Map();
  async function send(contract, method, callArgs = [], overrides = {}) {
    const runner = contract.runner.address;
    let nonce = nonceBook.get(runner);
    if (nonce === undefined) {
      nonce = Number(await provider.getTransactionCount(runner, "pending"));
    }
    const tx = await method(...callArgs, { ...overrides, nonce });
    nonceBook.set(runner, nonce + 1);
    return tx.wait();
  }

  const as = (w) => new ethers.Contract(address, artifact.abi, w);
  const cOwner = as(deployer);
  const cVendor = as(vendor);
  const cBuyer = as(buyer);

  if (advance) {
    const latest = await provider.getBlock("latest");
    const target = Number(latest.timestamp) + Number(PERIOD) + 60;
    await provider.send("evm_setNextBlockTimestamp", [target]);
    await provider.send("evm_mine", []);
    console.log(
      `Clock advanced to ${target} (>= checkpoint + 5 days). The waiting deal is now collectable by the time door.`
    );
    return;
  }

  const isVendor = await cOwner.checkDataOwnerStatus(vendor.address);
  if (!isVendor) {
    try {
      await send(cVendor, cVendor.requestDataOwnerStatus);
    } catch {
      // A pending request may already exist; addDataOwnerStatus consumes it.
    }
    await send(cOwner, cOwner.addDataOwnerStatus, [vendor.address]);
    console.log(`Vendor role granted to account #1 (${vendor.address}).`);
  } else {
    console.log(`Account #1 (${vendor.address}) is already a vendor.`);
  }

  async function seedDeal(
    tag,
    { deliver = true, authorize = false, reject = false, price = PRICE } = {}
  ) {
    const id = ethers.id(`s04-${tag}-${Date.now()}-${Math.random()}`);
    await send(cVendor, cVendor.registerDataset, [id, price]);
    await send(cBuyer, cBuyer.purchaseDataset, [id, vendor.address], {
      value: price,
    });
    if (deliver) {
      await send(cVendor, cVendor.passwordUpload, [
        buyer.address,
        id,
        "IV=",
        "key=",
      ]);
    }
    if (authorize) await send(cBuyer, cBuyer.allowWithdrawal, [id]);
    if (reject) await send(cBuyer, cBuyer.rejectPassword, [id]);
    return id;
  }

  if (exact) {
    const price82 = ethers.parseEther("8.2");
    const price205 = ethers.parseEther("2.05");
    console.log(`Seeding exact-amount deals on ${address} (rpc ${rpc})...`);
    const deal82 = await seedDeal("exact-8.2", {
      authorize: true,
      price: price82,
    });
    const deal205 = await seedDeal("exact-2.05", {
      authorize: true,
      price: price205,
    });
    console.log("");
    console.log("Seeded exact-amount deals (A-23):");
    console.log(`  8.2 ETH  -> ${deal82}`);
    console.log(`  2.05 ETH -> ${deal205}`);
    console.log("");
    console.log(
      "Open the client with account #1 (vendor) -> Profile -> Vendor view."
    );
    return;
  }

  console.log(`Seeding S-04 states on ${address} (rpc ${rpc})...`);
  const door1 = await seedDeal("door1", { authorize: true });
  const door2 = await seedDeal("door2");
  const rejected = await seedDeal("rejected", { reject: true });
  const pending = await seedDeal("pending", { deliver: false });

  console.log("");
  console.log("Seeded deals (price 0.02 ETH):");
  console.log(`  T1 door 1 (authorized):        ${door1}`);
  console.log(`  T2 door 2 (waiting period):    ${door2}`);
  console.log(`  T5 rejected (not collectable): ${rejected}`);
  console.log(`  Pending delivery (state):      ${pending}`);
  console.log("");
  console.log(
    "Open the client with account #1 (vendor) -> Profile -> Vendor view."
  );
  console.log(
    "For T2 'available', run again with --advance (no re-seed) and reload."
  );
}

main().catch((e) => {
  console.error("ERROR:", e.message);
  process.exit(1);
});
