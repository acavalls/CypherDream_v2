import assert from "node:assert/strict";
import { ethers } from "hardhat";

const X = ethers.id("purchase-dataset-x");
const Y = ethers.id("purchase-dataset-y");
const Z = ethers.id("purchase-dataset-z");

async function expectRevert(promise: Promise<unknown>): Promise<void> {
  let reverted = false;
  try {
    await promise;
  } catch {
    reverted = true;
  }
  assert.equal(reverted, true, "expected transaction to revert");
}

describe("S-03 compra, custodia y pago (A-04/A-02, A-33 preservada)", function () {
  let marketplace: any;
  let owner: any;
  let vendor: any;
  let otherVendor: any;
  let buyer: any;

  async function publish(id: string, price: bigint) {
    await (await marketplace.connect(vendor).registerDataset(id, price)).wait();
  }

  beforeEach(async function () {
    [owner, vendor, otherVendor, buyer] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("Marketplace");
    marketplace = await Factory.deploy();
    await marketplace.waitForDeployment();

    for (const account of [vendor, otherVendor]) {
      await (await marketplace.connect(account).requestDataOwnerStatus()).wait();
      await (
        await marketplace.connect(owner).addDataOwnerStatus(account.address)
      ).wait();
    }
  });

  it("A-04: comprar indicando un propietario erróneo revierte y no congela dinero", async function () {
    await publish(X, ethers.parseEther("2"));

    await expectRevert(
      marketplace
        .connect(buyer)
        .purchaseDataset(X, otherVendor.address, { value: ethers.parseEther("2") })
    );

    assert.equal(
      await marketplace.getTransactionBalance(
        X,
        buyer.address,
        otherVendor.address
      ),
      0n
    );
    assert.equal(
      await marketplace.getTransactionBalance(X, buyer.address, vendor.address),
      0n
    );
    assert.equal(await marketplace.isDataBuyer(buyer.address, X), false);
  });

  it("A-04: comprar al propietario real prospera y la custodia queda ligada a él", async function () {
    await publish(X, ethers.parseEther("2"));

    await (
      await marketplace
        .connect(buyer)
        .purchaseDataset(X, vendor.address, { value: ethers.parseEther("2") })
    ).wait();

    assert.equal(await marketplace.isDataBuyer(buyer.address, X), true);
    assert.equal(
      await marketplace.getTransactionBalance(X, buyer.address, vendor.address),
      ethers.parseEther("2")
    );
    assert.equal(
      await marketplace.getTransactionBalance(
        X,
        buyer.address,
        otherVendor.address
      ),
      0n
    );
  });

  it("A-03/P6: comprar un dataset retirado revierte", async function () {
    await publish(X, ethers.parseEther("2"));
    await (await marketplace.connect(vendor).removeDataset(X)).wait();

    await expectRevert(
      marketplace
        .connect(buyer)
        .purchaseDataset(X, vendor.address, { value: ethers.parseEther("2") })
    );
  });

  it("A-33/RN-14: menos que el precio revierte; exacto no devuelve; mayor devuelve el sobrante", async function () {
    await publish(X, ethers.parseEther("2"));

    await expectRevert(
      marketplace
        .connect(buyer)
        .purchaseDataset(X, vendor.address, { value: ethers.parseEther("1.999") })
    );

    const exactBalanceBefore = await ethers.provider.getBalance(buyer.address);
    const exact = await (
      await marketplace
        .connect(buyer)
        .purchaseDataset(X, vendor.address, { value: ethers.parseEther("2") })
    ).wait();
    const exactTx = await ethers.provider.getTransaction(exact.hash);
    const exactBalanceAfter = await ethers.provider.getBalance(buyer.address);
    assert.equal(
      exactBalanceAfter,
      exactBalanceBefore -
        ethers.parseEther("2") -
        exact.gasUsed * exactTx!.gasPrice
    );

    await publish(Y, ethers.parseEther("2"));
    const over = await (
      await marketplace
        .connect(buyer)
        .purchaseDataset(Y, vendor.address, { value: ethers.parseEther("2.5") })
    ).wait();
    const overTx = await ethers.provider.getTransaction(over.hash);
    const overBalanceAfter = await ethers.provider.getBalance(buyer.address);
    assert.equal(
      overBalanceAfter,
      exactBalanceAfter - ethers.parseEther("2") - over.gasUsed * overTx!.gasPrice
    );
  });

  it("A-33/RN-17: la custodia registra el precio, no lo pagado", async function () {
    await publish(X, ethers.parseEther("2"));
    await (
      await marketplace
        .connect(buyer)
        .purchaseDataset(X, vendor.address, { value: ethers.parseEther("2.5") })
    ).wait();

    assert.equal(
      await marketplace.getTransactionBalance(X, buyer.address, vendor.address),
      ethers.parseEther("2")
    );
  });

  it("A-33/RN-18/RN-19: acceso inmediato y checkpoint del comprador en el bloque del pago", async function () {
    await publish(X, ethers.parseEther("2"));
    const receipt = await (
      await marketplace
        .connect(buyer)
        .purchaseDataset(X, vendor.address, { value: ethers.parseEther("2") })
    ).wait();
    const block = await ethers.provider.getBlock(receipt.blockNumber);

    assert.equal(await marketplace.isDataBuyer(buyer.address, X), true);
    const ids: string[] = await marketplace.getBuyerDatasetsList(buyer.address);
    assert.equal(ids.map((id) => id.toLowerCase()).includes(X), true);
    assert.equal(
      await marketplace.getWithdrawalCheckpointStartBuyer(
        X,
        buyer.address,
        vendor.address
      ),
      BigInt(block!.timestamp)
    );
  });

  it("A-33/RN-16: la segunda compra del mismo trío revierte", async function () {
    await publish(X, ethers.parseEther("2"));
    await (
      await marketplace
        .connect(buyer)
        .purchaseDataset(X, vendor.address, { value: ethers.parseEther("2") })
    ).wait();

    await expectRevert(
      marketplace
        .connect(buyer)
        .purchaseDataset(X, vendor.address, { value: ethers.parseEther("2") })
    );
  });

  it("A-02/RN-21: tras comprar se registra la clave una vez y no es rotable", async function () {
    await publish(X, ethers.parseEther("2"));

    await expectRevert(
      marketplace
        .connect(buyer)
        .registerPublicKey(vendor.address, X, "key-before-purchase")
    );

    await (
      await marketplace
        .connect(buyer)
        .purchaseDataset(X, vendor.address, { value: ethers.parseEther("2") })
    ).wait();

    await (
      await marketplace
        .connect(buyer)
        .registerPublicKey(vendor.address, X, "buyer-public-key")
    ).wait();
    assert.equal(await marketplace.getPublicKey(buyer.address), "buyer-public-key");

    await expectRevert(
      marketplace
        .connect(buyer)
        .registerPublicKey(vendor.address, X, "another-key")
    );
    assert.equal(await marketplace.getPublicKey(buyer.address), "buyer-public-key");
  });
});
