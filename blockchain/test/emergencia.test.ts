import assert from "node:assert/strict";
import { ethers } from "hardhat";

// S-09 (P11/RN-50): the emergency pause is preserved with its exact
// semantics. Only the owner pauses/unpauses; while paused every mutation
// reverts, reads stay alive and the custody does not move. Unpausing
// repairs the previously failed operation.

const X = ethers.id("emergency-dataset-x");
const Y = ethers.id("emergency-dataset-y");

async function expectRevert(promise: Promise<unknown>): Promise<void> {
  let reverted = false;
  try {
    await promise;
  } catch {
    reverted = true;
  }
  assert.equal(reverted, true, "expected transaction to revert");
}

describe("S-09 emergencia: la pausa congela mutaciones y conserva lecturas (P11/RN-50)", function () {
  let marketplace: any;
  let owner: any;
  let vendor: any;
  let buyer: any;
  let other: any;

  beforeEach(async function () {
    [owner, vendor, buyer, other] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("Marketplace");
    marketplace = await Factory.deploy();
    await marketplace.waitForDeployment();

    await (
      await marketplace.connect(vendor).requestDataOwnerStatus()
    ).wait();
    await (
      await marketplace.connect(owner).addDataOwnerStatus(vendor.address)
    ).wait();
    await (
      await marketplace
        .connect(vendor)
        .registerDataset(X, ethers.parseEther("2"))
    ).wait();
    await (
      await marketplace
        .connect(buyer)
        .purchaseDataset(X, vendor.address, { value: ethers.parseEther("2") })
    ).wait();
  });

  it("el propietario pausa y el estado queda registrado", async function () {
    assert.equal(await marketplace.paused(), false);
    await (await marketplace.connect(owner).pause()).wait();
    assert.equal(await marketplace.paused(), true);
  });

  it("en pausa, registerDataset revierte", async function () {
    await (await marketplace.connect(owner).pause()).wait();
    await expectRevert(
      marketplace.connect(vendor).registerDataset(Y, ethers.parseEther("1"))
    );
  });

  it("en pausa, purchaseDataset revierte y no mueve dinero", async function () {
    await (await marketplace.connect(owner).pause()).wait();
    const before = await ethers.provider.getBalance(
      await marketplace.getAddress()
    );
    await expectRevert(
      marketplace
        .connect(other)
        .purchaseDataset(X, vendor.address, { value: ethers.parseEther("2") })
    );
    const after = await ethers.provider.getBalance(
      await marketplace.getAddress()
    );
    assert.equal(after, before);
  });

  it("en pausa, passwordUpload revierte", async function () {
    await (await marketplace.connect(owner).pause()).wait();
    await expectRevert(
      marketplace
        .connect(vendor)
        .passwordUpload(buyer.address, X, "IV=", "key=")
    );
  });

  it("en pausa, withdrawTransactionBalance revierte", async function () {
    await (await marketplace.connect(owner).pause()).wait();
    await expectRevert(
      marketplace
        .connect(vendor)
        .withdrawTransactionBalance(buyer.address, X)
    );
  });

  it("en pausa, addAdmin revierte", async function () {
    await (await marketplace.connect(owner).pause()).wait();
    await expectRevert(marketplace.connect(owner).addAdmin(other.address));
  });

  it("en pausa, las lecturas siguen vivas y la custodia permanece", async function () {
    await (await marketplace.connect(owner).pause()).wait();
    assert.equal(await marketplace.getWithdrawalPeriod(), 432000n);
    assert.equal(await marketplace.checkAdminStatus(owner.address), true);
    assert.equal(
      await marketplace.getDatasetPrice(X),
      ethers.parseEther("2")
    );
    assert.equal(
      await marketplace.getTransactionBalance(X, buyer.address, vendor.address),
      ethers.parseEther("2")
    );
    assert.equal(
      await ethers.provider.getBalance(await marketplace.getAddress()),
      ethers.parseEther("2")
    );
  });

  it("pausar desde una cuenta que no es el propietario revierte", async function () {
    await expectRevert(marketplace.connect(other).pause());
  });

  it("reanudar desde una cuenta que no es el propietario revierte", async function () {
    await (await marketplace.connect(owner).pause()).wait();
    await expectRevert(marketplace.connect(other).unpause());
    assert.equal(await marketplace.paused(), true);
  });

  it("unpause repara la operación que falló durante la pausa", async function () {
    await (await marketplace.connect(owner).pause()).wait();
    await expectRevert(
      marketplace
        .connect(vendor)
        .passwordUpload(buyer.address, X, "IV=", "key=")
    );
    await (await marketplace.connect(owner).unpause()).wait();
    assert.equal(await marketplace.paused(), false);
    await (
      await marketplace
        .connect(vendor)
        .passwordUpload(buyer.address, X, "IV=", "key=")
    ).wait();
  });

  it("pausar dos veces revierte y reanudar en activo revierte", async function () {
    await (await marketplace.connect(owner).pause()).wait();
    await expectRevert(marketplace.connect(owner).pause());
    await (await marketplace.connect(owner).unpause()).wait();
    await expectRevert(marketplace.connect(owner).unpause());
  });
});

// S-09 (P12): the destruction is retired. Neither destroy nor destroyAndSend
// exists in the ABI, and raw calls to their selectors revert (no fallback),
// so the contract balance (custody) can never be drained.
describe("S-09 emergencia: la destrucción se retira (P12)", function () {
  let marketplace: any;
  let owner: any;
  let vendor: any;
  let buyer: any;

  beforeEach(async function () {
    [owner, vendor, buyer] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("Marketplace");
    marketplace = await Factory.deploy();
    await marketplace.waitForDeployment();

    await (
      await marketplace.connect(vendor).requestDataOwnerStatus()
    ).wait();
    await (
      await marketplace.connect(owner).addDataOwnerStatus(vendor.address)
    ).wait();
    await (
      await marketplace
        .connect(vendor)
        .registerDataset(X, ethers.parseEther("2"))
    ).wait();
    await (
      await marketplace
        .connect(buyer)
        .purchaseDataset(X, vendor.address, { value: ethers.parseEther("2") })
    ).wait();
  });

  it("el ABI no expone destroy ni destroyAndSend", async function () {
    assert.equal(marketplace.interface.hasFunction("destroy"), false);
    assert.equal(marketplace.interface.hasFunction("destroyAndSend"), false);
  });

  it("llamar al selector destroy() revierte y la custodia permanece", async function () {
    const address = await marketplace.getAddress();
    const before = await ethers.provider.getBalance(address);
    const data = ethers.dataSlice(ethers.id("destroy()"), 0, 4);
    await expectRevert(owner.sendTransaction({ to: address, data }));
    const after = await ethers.provider.getBalance(address);
    assert.equal(after, before);
  });

  it("llamar al selector destroyAndSend(address) revierte y no drena", async function () {
    const address = await marketplace.getAddress();
    const before = await ethers.provider.getBalance(address);
    const data = ethers.concat([
      ethers.dataSlice(ethers.id("destroyAndSend(address)"), 0, 4),
      ethers.zeroPadValue(buyer.address, 32),
    ]);
    await expectRevert(owner.sendTransaction({ to: address, data }));
    const after = await ethers.provider.getBalance(address);
    assert.equal(after, before);
    assert.equal(before, ethers.parseEther("2"));
  });
});
