// On-chain smoke validation for domain S-01 (roles and access).
// Specs: specs/001-acceso-roles-personal (inverse) /
// specs/012-acceso-roles-personal (target). The 9 checks mirror
// specs/012-acceso-roles-personal/demo-fase-1.md section 3.
//
// Deploys a FRESH Marketplace so the checks always start from a clean
// state; it never touches the contract used by the UI demo.
//
// Usage:
//   node onchain-validation.cjs [RPC_URL]
//   VAL_RPC=http://127.0.0.1:8545 node onchain-validation.cjs
//
// Intended for the local demo network (Hardhat node, chain 31337) with
// the public test mnemonic "test test ... junk". Demo only - never with
// real funds.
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
  const [deployer, buyer, other] = [
    wallet(0).connect(provider),
    wallet(1).connect(provider),
    wallet(2).connect(provider),
  ];

  // ethers v6 reads the nonce with the "pending" tag, which Hardhat
  // automine can serve STALE right after a mined block; the next send
  // then fails with NONCE_EXPIRED ("nonce has already been used").
  // Nonces are therefore tracked locally: read once per account,
  // incremented after every broadcast. A send that fails at estimation
  // (an expected revert) never reaches the node, so its nonce is kept.
  const nonceBook = new Map();
  async function peekNonce(address) {
    let n = nonceBook.get(address);
    if (n === undefined) {
      n = Number(await provider.getTransactionCount(address, "pending"));
    }
    return n;
  }
  async function send(contract, method, ...args) {
    const address = contract.runner.address;
    const nonce = await peekNonce(address);
    const tx = await method(...args, { nonce });
    nonceBook.set(address, nonce + 1);
    return tx.wait();
  }

  const deployNonce = await peekNonce(deployer.address);
  const factory = new ethers.ContractFactory(
    artifact.abi,
    artifact.bytecode,
    deployer
  );
  const market = await factory.deploy({ nonce: deployNonce });
  await market.waitForDeployment();
  nonceBook.set(deployer.address, deployNonce + 1);
  const address = await market.getAddress();
  console.log(`Fresh Marketplace at ${address} (rpc ${rpc})`);

  const as = (w) => new ethers.Contract(address, artifact.abi, w);
  const cAdmin = as(deployer);
  const cBuyer = as(buyer);
  const cOther = as(other);

  // RN-01: the deployer is born owner and admin (unchanged).
  const rn01 =
    (await cAdmin.checkAdminStatus(deployer.address)) &&
    (await cAdmin.checkMKOwnerStatus(deployer.address));
  report("RN-01: deployer is admin and owner", rn01);

  // FR-005 (P13): single request; a duplicate reverts.
  await send(cBuyer, cBuyer.requestDataOwnerStatus);
  report("FR-005: buyer requests vendor status (stays pending)", true);
  let dupRevert = false;
  try {
    await send(cBuyer, cBuyer.requestDataOwnerStatus);
  } catch (e) {
    dupRevert = true;
  }
  report("P13: duplicate request REVERTS", dupRevert);

  // FR-008 (P13): the list holds the address exactly once.
  let list = await cAdmin.getDataOwnerRequestStatusArray();
  report(
    "P13: pending list holds the account exactly once",
    list.length === 1 && list[0].toLowerCase() === buyer.address.toLowerCase(),
    JSON.stringify(list)
  );

  // FR-006 (P13): approval is BY ADDRESS.
  await send(cAdmin, cAdmin.addDataOwnerStatus, buyer.address);
  list = await cAdmin.getDataOwnerRequestStatusArray();
  const isVendor = await cAdmin.checkDataOwnerStatus(buyer.address);
  report(
    "P13: approval BY ADDRESS; entry disappears (no zombies)",
    isVendor && list.length === 0
  );

  // FR-004 (P24): granting admin to a vendor REVERTS.
  let p24a = false;
  try {
    await send(cAdmin, cAdmin.addAdmin, buyer.address);
  } catch (e) {
    p24a = true;
  }
  report("P24: granting admin to a vendor REVERTS", p24a);

  // FR-007 (P24): an admin cannot request vendor status.
  let p24b = false;
  try {
    await send(cAdmin, cAdmin.requestDataOwnerStatus);
  } catch (e) {
    p24b = true;
  }
  report("P24: admin requesting vendor status REVERTS", p24b);

  // P13: rejection BY ADDRESS from another account.
  await send(cOther, cOther.requestDataOwnerStatus);
  await send(cAdmin, cAdmin.removeDataOwnerStatusRequest, other.address);
  list = await cAdmin.getDataOwnerRequestStatusArray();
  const stillBuyer = !(await cAdmin.checkDataOwnerStatus(other.address));
  report(
    "P13: rejection BY ADDRESS; account returns to buyer and list is clean",
    stillBuyer && list.length === 0
  );

  // RN-05 (unchanged): vendor removal with empty inventory succeeds.
  await send(cAdmin, cAdmin.removeDataOwnerStatus, buyer.address);
  const stillVendor = await cAdmin.checkDataOwnerStatus(buyer.address);
  report("RN-05: vendor removal with empty inventory succeeds", !stillVendor);

  console.log(`S-01 smoke finished: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

main().catch((e) => {
  console.error("ERROR:", e.message);
  process.exit(1);
});
