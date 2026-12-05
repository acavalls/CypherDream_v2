import assert from "node:assert/strict";
import { ethers } from "hardhat";

const X = ethers.id("dataset-x");
const Y = ethers.id("dataset-y");

async function expectRevert(promise: Promise<unknown>): Promise<void> {
  let reverted = false;
  try {
    await promise;
  } catch {
    reverted = true;
  }
  assert.equal(reverted, true, "expected transaction to revert");
}

describe("S-02 catálogo (P6/P8/P10)", function () {
  let marketplace: any;
  let owner: any;
  let vendorA: any;
  let vendorB: any;
  let buyer: any;
  let outsider: any;

  async function publish(id: string, price: bigint = ethers.parseEther("2")) {
    await (await marketplace.connect(vendorA).registerDataset(id, price)).wait();
  }

  async function closeSale(id: string) {
    await (
      await marketplace.connect(vendorA).passwordUpload(buyer.address, id, "iv", "key")
    ).wait();
    await (await marketplace.connect(buyer).allowWithdrawal(id)).wait();
    await (
      await marketplace
        .connect(vendorA)
        .withdrawTransactionBalance(buyer.address, id)
    ).wait();
  }

  beforeEach(async function () {
    [owner, vendorA, vendorB, buyer, outsider] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("Marketplace");
    marketplace = await Factory.deploy();
    await marketplace.waitForDeployment();

    await (await marketplace.connect(vendorA).requestDataOwnerStatus()).wait();
    await (
      await marketplace.connect(owner).addDataOwnerStatus(vendorA.address)
    ).wait();
    await (await marketplace.connect(vendorB).requestDataOwnerStatus()).wait();
    await (
      await marketplace.connect(owner).addDataOwnerStatus(vendorB.address)
    ).wait();
  });

  it("P8: solo el primer registrante puede vender el identificador", async function () {
    await publish(X);

    assert.equal(await marketplace.isDatasetActive(X), true);
    assert.equal(await marketplace.getDatasetOwner(X), vendorA.address);
    assert.equal(await marketplace.getDatasetPrice(X), ethers.parseEther("2"));

    await expectRevert(
      marketplace.connect(vendorB).registerDataset(X, ethers.parseEther("5"))
    );
    assert.equal(await marketplace.getDatasetPrice(X), ethers.parseEther("2"));

    await expectRevert(
      marketplace.connect(vendorA).registerDataset(X, ethers.parseEther("3"))
    );

    await (
      await marketplace.connect(vendorB).registerDataset(Y, ethers.parseEther("1"))
    ).wait();
    assert.equal(await marketplace.getDatasetOwner(Y), vendorB.address);
  });

  it("P10: una compra en curso bloquea la baja; cerrada, la baja prospera", async function () {
    await publish(X);
    await (
      await marketplace
        .connect(buyer)
        .purchaseDataset(X, vendorA.address, { value: ethers.parseEther("2") })
    ).wait();

    assert.equal(await marketplace.getDatasetOpenPurchases(X), 1n);
    await expectRevert(marketplace.connect(vendorA).removeDataset(X));

    await closeSale(X);
    assert.equal(await marketplace.getDatasetOpenPurchases(X), 0n);
    await (await marketplace.connect(vendorA).removeDataset(X)).wait();

    assert.equal(await marketplace.isDatasetActive(X), false);
    assert.equal(await marketplace.getDatasetPrice(X), 0n);
    assert.equal(await marketplace.getDatasetOwner(X), vendorA.address);
  });

  it("P10: una compra recuperada no bloquea la baja", async function () {
    await publish(X);
    await (
      await marketplace
        .connect(buyer)
        .purchaseDataset(X, vendorA.address, { value: ethers.parseEther("2") })
    ).wait();

    await ethers.provider.send("evm_increaseTime", [5 * 24 * 60 * 60]);
    await ethers.provider.send("evm_mine", []);
    await (
      await marketplace.connect(buyer).recoverTransactionBalance(vendorA.address, X)
    ).wait();

    assert.equal(await marketplace.getDatasetOpenPurchases(X), 0n);
    await (await marketplace.connect(vendorA).removeDataset(X)).wait();
    assert.equal(await marketplace.isDatasetActive(X), false);
  });

  it("P6/A-03: el dataset retirado no es comprable ni editable", async function () {
    await publish(X);
    await (await marketplace.connect(vendorA).removeDataset(X)).wait();

    await expectRevert(
      marketplace
        .connect(buyer)
        .purchaseDataset(X, vendorA.address, { value: ethers.parseEther("2") })
    );
    await expectRevert(
      marketplace.connect(vendorA).updateDatasetPrice(X, ethers.parseEther("1"))
    );
    await expectRevert(
      marketplace.connect(vendorB).registerDataset(X, ethers.parseEther("5"))
    );

    await (
      await marketplace.connect(vendorA).registerDataset(X, ethers.parseEther("1"))
    ).wait();
    assert.equal(await marketplace.isDatasetActive(X), true);
    assert.equal(await marketplace.getDatasetPrice(X), ethers.parseEther("1"));
    assert.equal(await marketplace.getOwnerDatasetsHistoryCount(vendorA.address), 1n);

    await expectRevert(
      marketplace.connect(vendorB).registerDataset(X, ethers.parseEther("2"))
    );
  });

  it("RN-10: cambiar el precio no altera la custodia de compras previas", async function () {
    await publish(X);
    await (
      await marketplace
        .connect(buyer)
        .purchaseDataset(X, vendorA.address, { value: ethers.parseEther("2") })
    ).wait();

    await (
      await marketplace.connect(vendorA).updateDatasetPrice(X, ethers.parseEther("1"))
    ).wait();

    assert.equal(await marketplace.getDatasetPrice(X), ethers.parseEther("1"));
    assert.equal(
      await marketplace.getTransactionBalance(X, buyer.address, vendorA.address),
      ethers.parseEther("2")
    );
  });

  it("el historial del vendedor conserva los retirados y no duplica", async function () {
    await publish(X);
    await (
      await marketplace.connect(vendorA).registerDataset(Y, 1n)
    ).wait();
    await (await marketplace.connect(vendorA).removeDataset(X)).wait();

    const history = await marketplace.getOwnerDatasetsHistory(vendorA.address);
    assert.equal(history.length, 2);
    assert.equal(history.includes(X), true);
    assert.equal(history.includes(Y), true);

    const active = await marketplace.getOwnerDatasetsList(vendorA.address);
    assert.equal(active.length, 1);
    assert.equal(active[0], Y);

    await (
      await marketplace.connect(vendorA).registerDataset(X, 3n)
    ).wait();
    assert.equal(await marketplace.getOwnerDatasetsHistoryCount(vendorA.address), 2n);
  });

  it("un usuario sin rol de vendedor no puede publicar", async function () {
    await expectRevert(
      marketplace.connect(outsider).registerDataset(X, ethers.parseEther("1"))
    );
  });
});
