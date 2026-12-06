import assert from "node:assert/strict";
import { ethers, network } from "hardhat";

// A-10: reparto con un solo truncado; la comisión absorbe el redondeo.
// A-44: getFees() expone el acumulador; getBalance() es el total custodiado.
// A-45: el retiro del vendedor no escribe la marca del comprador.
const PERIOD = 5n * 24n * 60n * 60n; // withdrawalWaitPeriod = 5 days

async function expectRevert(promise: Promise<unknown>): Promise<void> {
  let reverted = false;
  try {
    await promise;
  } catch {
    reverted = true;
  }
  assert.equal(reverted, true, "expected transaction to revert");
}

async function setNext(ts: bigint): Promise<void> {
  await network.provider.send("evm_setNextBlockTimestamp", [Number(ts)]);
}

describe("S-04 cobro, comisiones y cierre (A-10/A-44/A-45)", function () {
  let marketplace: any;
  let owner: any;
  let vendor: any;
  let buyer: any;

  async function publish(id: string, price: bigint) {
    await (await marketplace.connect(vendor).registerDataset(id, price)).wait();
  }

  async function buy(id: string, price: bigint) {
    await (
      await marketplace
        .connect(buyer)
        .purchaseDataset(id, vendor.address, { value: price })
    ).wait();
  }

  async function deliver(id: string): Promise<bigint> {
    await (
      await marketplace
        .connect(vendor)
        .passwordUpload(buyer.address, id, "IV=", "key=")
    ).wait();
    return await marketplace.getWithdrawalCheckpointStartOwner(
      id,
      buyer.address,
      vendor.address
    );
  }

  // Compra + entrega: deja la deal en puerta 2 (plazo) y lista para cobrar.
  async function openDeal(id: string, price: bigint): Promise<bigint> {
    await publish(id, price);
    await buy(id, price);
    return await deliver(id);
  }

  async function withdraw(id: string) {
    return (
      await marketplace
        .connect(vendor)
        .withdrawTransactionBalance(buyer.address, id)
    ).wait();
  }

  beforeEach(async function () {
    [owner, vendor, buyer] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("Marketplace");
    marketplace = await Factory.deploy();
    await marketplace.waitForDeployment();

    await (await marketplace.connect(vendor).requestDataOwnerStatus()).wait();
    await (
      await marketplace.connect(owner).addDataOwnerStatus(vendor.address)
    ).wait();
  });

  it("A-10/US2: reparto 95/5 con un solo truncado y 0 wei huérfanos en las fronteras", async function () {
    const cases: Array<[string, bigint, bigint, bigint]> = [
      ["99", 99n, 94n, 5n],
      ["19", 19n, 18n, 1n],
      ["20", 20n, 19n, 1n],
      ["21", 21n, 19n, 2n],
      ["1", 1n, 0n, 1n],
      ["101", 101n, 95n, 6n],
    ];
    let expectedFees = 0n;

    for (const [label, price, expectedRest, expectedFee] of cases) {
      const id = ethers.id("a10-" + label);
      const deliveredAt = await openDeal(id, price);

      const feesBefore = await marketplace.getFees();
      const contractBefore = await ethers.provider.getBalance(
        await marketplace.getAddress()
      );
      const sellerBefore = await ethers.provider.getBalance(vendor.address);

      await setNext(deliveredAt + PERIOD);
      const receipt = await withdraw(id);
      const tx = await ethers.provider.getTransaction(receipt.hash);

      const sellerAfter = await ethers.provider.getBalance(vendor.address);
      const contractAfter = await ethers.provider.getBalance(
        await marketplace.getAddress()
      );

      assert.equal(
        sellerAfter,
        sellerBefore + expectedRest - receipt.gasUsed * tx!.gasPrice,
        "vendedor " + label
      );
      assert.equal(
        contractBefore - contractAfter,
        expectedRest,
        "salida del contrato " + label
      );
      expectedFees += expectedFee;
      assert.equal(
        await marketplace.getFees(),
        feesBefore + expectedFee,
        "comisión " + label
      );
      assert.equal(
        await marketplace.getFees(),
        expectedFees,
        "comisión acumulada " + label
      );
      // A-10: vendedor + comisión = custodia, sin residuo huérfano.
      assert.equal(expectedRest + expectedFee, price, "huérfanos " + label);
    }
  });

  it("A-44/US5: getFees() solo comisiones; getBalance() incluye la custodia abierta", async function () {
    const idPaid = ethers.id("a44-paid");
    const idOpen = ethers.id("a44-open");
    await openDeal(idPaid, ethers.parseEther("2"));
    await openDeal(idOpen, ethers.parseEther("2"));

    // Cobrar la primera por la puerta 1 para acumular comisión.
    await (
      await marketplace.connect(buyer).allowWithdrawal(idPaid)
    ).wait();
    await withdraw(idPaid);

    const fees = await marketplace.getFees();
    assert.equal(fees, ethers.parseEther("0.1"), "comisión del 5 % de 2 ETH");

    const custody =
      await marketplace.getTransactionBalance(
        idOpen,
        buyer.address,
        vendor.address
      );
    assert.equal(custody, ethers.parseEther("2"));
    assert.equal(
      await marketplace.getBalance(),
      await ethers.provider.getBalance(await marketplace.getAddress())
    );
    // A-44: getBalance() = custodias abiertas + comisiones.
    assert.equal(await marketplace.getBalance(), custody + fees);
    assert.equal((await marketplace.getBalance()) > fees, true);
  });

  it("US1/RN-29: la puerta 1 cobra de inmediato, sin agotar el plazo", async function () {
    const id = ethers.id("door1-immediate");
    const deliveredAt = await openDeal(id, ethers.parseEther("2"));
    await (
      await marketplace.connect(buyer).allowWithdrawal(id)
    ).wait();

    const receipt = await withdraw(id);
    const block = await ethers.provider.getBlock(receipt.blockNumber);
    assert.equal(
      BigInt(block!.timestamp) < deliveredAt + PERIOD,
      true,
      "cobra antes del plazo: solo la puerta 1 lo permite"
    );
    assert.equal(await marketplace.getFees(), ethers.parseEther("0.1"));
  });

  it("US1/RN-29: un segundo antes del plazo el retiro revierte", async function () {
    const id = ethers.id("door2-before");
    const deliveredAt = await openDeal(id, ethers.parseEther("2"));

    await setNext(deliveredAt + PERIOD - 1n);
    await expectRevert(
      marketplace
        .connect(vendor)
        .withdrawTransactionBalance(buyer.address, id)
    );
  });

  it("US1/RN-29: en el segundo exacto del plazo el retiro prospera (frontera inclusiva)", async function () {
    const id = ethers.id("door2-exact");
    const deliveredAt = await openDeal(id, ethers.parseEther("2"));

    const sellerBefore = await ethers.provider.getBalance(vendor.address);
    await setNext(deliveredAt + PERIOD);
    const receipt = await withdraw(id);
    const tx = await ethers.provider.getTransaction(receipt.hash);
    const sellerAfter = await ethers.provider.getBalance(vendor.address);

    assert.equal(
      sellerAfter,
      sellerBefore +
        ethers.parseEther("1.9") -
        receipt.gasUsed * tx!.gasPrice
    );
  });

  it("A-45/US4: la puerta 2 NO marca la autorización; el cierre es irreversible", async function () {
    const id = ethers.id("a45-door2");
    const deliveredAt = await openDeal(id, ethers.parseEther("2"));
    assert.equal(await marketplace.getWithdrawalStatus(buyer.address, id), false);

    await setNext(deliveredAt + PERIOD);
    await withdraw(id);

    // A-45: el retiro del vendedor ya no escribe allowWithdrawalbyDataPurchaser.
    assert.equal(await marketplace.getWithdrawalStatus(buyer.address, id), false);
    assert.equal(
      await marketplace.getTransactionWithdrawStatus(
        id,
        buyer.address,
        vendor.address
      ),
      true
    );
    assert.equal(await marketplace.getDatasetOpenPurchases(id), 0n);
    assert.equal(
      await marketplace.getTransactionBalance(id, buyer.address, vendor.address),
      0n
    );

    // Cierre irreversible: repetir el retiro revierte.
    await expectRevert(
      marketplace
        .connect(vendor)
        .withdrawTransactionBalance(buyer.address, id)
    );

    // El comprador todavía puede autorizar (la clave sigue entregada).
    await (await marketplace.connect(buyer).allowWithdrawal(id)).wait();
    assert.equal(await marketplace.getWithdrawalStatus(buyer.address, id), true);
  });

  it("A-45/US4: la puerta 1 sí marca la autorización y se conserva tras cobrar", async function () {
    const id = ethers.id("a45-door1");
    await openDeal(id, ethers.parseEther("2"));
    await (await marketplace.connect(buyer).allowWithdrawal(id)).wait();
    assert.equal(await marketplace.getWithdrawalStatus(buyer.address, id), true);

    await withdraw(id);
    assert.equal(await marketplace.getWithdrawalStatus(buyer.address, id), true);
    assert.equal(
      await marketplace.getTransactionWithdrawStatus(
        id,
        buyer.address,
        vendor.address
      ),
      true
    );
    await expectRevert(
      marketplace
        .connect(vendor)
        .withdrawTransactionBalance(buyer.address, id)
    );
  });

  it("A-44/RN-33: ownerWithdrawal cobra todas las fees, deja la custodia intacta y es idempotente", async function () {
    const idPaid = ethers.id("owner-paid");
    const idRejected = ethers.id("owner-rejected");

    await openDeal(idPaid, ethers.parseEther("2"));
    await publish(idRejected, ethers.parseEther("2"));
    await buy(idRejected, ethers.parseEther("2"));
    await deliver(idRejected);
    await (
      await marketplace.connect(buyer).rejectPassword(idRejected)
    ).wait();

    // Cobrar la deal válida por la puerta 1 para acumular comisión.
    await (await marketplace.connect(buyer).allowWithdrawal(idPaid)).wait();
    await withdraw(idPaid);

    const fees = await marketplace.getFees();
    assert.equal(fees, ethers.parseEther("0.1"));

    const ownerBefore = await ethers.provider.getBalance(owner.address);
    const contractBefore = await ethers.provider.getBalance(
      await marketplace.getAddress()
    );
    const receipt = await (
      await marketplace.connect(owner).ownerWithdrawal()
    ).wait();
    const tx = await ethers.provider.getTransaction(receipt.hash);
    const ownerAfter = await ethers.provider.getBalance(owner.address);
    const contractAfter = await ethers.provider.getBalance(
      await marketplace.getAddress()
    );

    assert.equal(await marketplace.getFees(), 0n);
    assert.equal(
      ownerAfter,
      ownerBefore + fees - receipt.gasUsed * tx!.gasPrice
    );
    assert.equal(contractBefore - contractAfter, fees);
    // El contrato conserva solo la custodia íntegra de la deal rechazada.
    assert.equal(contractAfter, ethers.parseEther("2"));

    // Idempotente: repetir transfiere 0 y no revierte.
    const ownerBefore2 = await ethers.provider.getBalance(owner.address);
    const receipt2 = await (
      await marketplace.connect(owner).ownerWithdrawal()
    ).wait();
    const tx2 = await ethers.provider.getTransaction(receipt2.hash);
    const ownerAfter2 = await ethers.provider.getBalance(owner.address);
    assert.equal(ownerAfter2, ownerBefore2 - receipt2.gasUsed * tx2!.gasPrice);
    assert.equal(
      await ethers.provider.getBalance(await marketplace.getAddress()),
      ethers.parseEther("2")
    );
  });

  it("T5/S-04: una deal rechazada no se puede cobrar y conserva su custodia", async function () {
    const id = ethers.id("rejected-no-collect");
    const price = ethers.parseEther("2");
    const deliveredAt = await openDeal(id, price);

    await (await marketplace.connect(buyer).rejectPassword(id)).wait();
    assert.equal(
      await marketplace.getPasswordUploadStatus(buyer.address, id),
      false
    );

    const feesBefore = await marketplace.getFees();
    await setNext(deliveredAt + PERIOD);
    await expectRevert(
      marketplace
        .connect(vendor)
        .withdrawTransactionBalance(buyer.address, id)
    );

    assert.equal(await marketplace.getFees(), feesBefore);
    assert.equal(
      await marketplace.getTransactionBalance(id, buyer.address, vendor.address),
      price
    );
    assert.equal(
      await marketplace.getTransactionWithdrawStatus(
        id,
        buyer.address,
        vendor.address
      ),
      false
    );
  });

  it("RN-31: la recuperación del comprador devuelve el 100 % y no genera fees", async function () {
    const id = ethers.id("recover-full");
    const price = ethers.parseEther("2");
    await publish(id, price);
    await buy(id, price);

    const purchasedAt = await marketplace.getWithdrawalCheckpointStartBuyer(
      id,
      buyer.address,
      vendor.address
    );
    const feesBefore = await marketplace.getFees();
    const buyerBefore = await ethers.provider.getBalance(buyer.address);

    await setNext(purchasedAt + PERIOD);
    const receipt = await (
      await marketplace
        .connect(buyer)
        .recoverTransactionBalance(vendor.address, id)
    ).wait();
    const tx = await ethers.provider.getTransaction(receipt.hash);
    const buyerAfter = await ethers.provider.getBalance(buyer.address);

    assert.equal(
      buyerAfter,
      buyerBefore + price - receipt.gasUsed * tx!.gasPrice
    );
    assert.equal(await marketplace.getFees(), feesBefore);
    assert.equal(await marketplace.isDataBuyer(buyer.address, id), false);
    assert.equal(
      await marketplace.getTransactionBalance(id, buyer.address, vendor.address),
      0n
    );
  });
});
