import { readFileSync } from "node:fs";
import { Contract, JsonRpcProvider } from "ethers";

const EXPECTED_EVENT = {
  PUBLISHED: "DatasetRegistered",
  REACTIVATED: "DatasetRegistered",
  PRICE_UPDATED: "PriceUpdated",
  REMOVED: "DatasetRemoved",
};

const ADDRESS_PATTERN = /^0x[0-9a-fA-F]{40}$/;

export class VerificationError extends Error {
  constructor(message) {
    super(message);
    this.name = "VerificationError";
  }
}

export class RpcUnavailableError extends Error {
  constructor(message) {
    super(message);
    this.name = "RpcUnavailableError";
  }
}

function sameAddress(left, right) {
  return (
    typeof left === "string" &&
    typeof right === "string" &&
    left.toLowerCase() === right.toLowerCase()
  );
}

export function createVerifier({
  rpcUrl,
  marketplaceAddress,
  artifactPath,
  chainId,
}) {
  if (!ADDRESS_PATTERN.test(marketplaceAddress ?? "")) {
    throw new RpcUnavailableError(
      "MARKETPLACE_ADDRESS is not configured with a valid address"
    );
  }
  const artifact = JSON.parse(readFileSync(artifactPath, "utf8"));
  let provider;
  let contract;

  function getProvider() {
    if (!provider) {
      provider = new JsonRpcProvider(rpcUrl, chainId);
    }
    return provider;
  }

  function getContract() {
    if (!contract) {
      contract = new Contract(marketplaceAddress, artifact.abi, getProvider());
    }
    return contract;
  }

  async function readOwner(datasetId) {
    try {
      return await getContract().getDatasetOwner(datasetId);
    } catch (error) {
      if (error instanceof RpcUnavailableError) throw error;
      throw new RpcUnavailableError(
        `RPC call failed: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  async function readReceipt(txHash) {
    try {
      return await getProvider().getTransactionReceipt(txHash);
    } catch (error) {
      throw new RpcUnavailableError(
        `RPC call failed: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  function matchesExpectedLog(event, parsed) {
    if (event.type === "PUBLISHED" || event.type === "REACTIVATED") {
      return sameAddress(parsed.args.DatasetId, event.datasetId);
    }
    if (event.type === "PRICE_UPDATED") {
      return (
        sameAddress(parsed.args.DatasetId, event.datasetId) &&
        parsed.args.newPrice === BigInt(event.priceWei)
      );
    }
    return (
      sameAddress(parsed.args.DatasetId, event.datasetId) &&
      sameAddress(parsed.args.DataOwner, event.owner)
    );
  }

  function findExpectedLog(event, receipt) {
    const expectedName = EXPECTED_EVENT[event.type];
    for (const log of receipt.logs) {
      if (!sameAddress(log.address, marketplaceAddress)) continue;
      let parsed;
      try {
        parsed = getContract().interface.parseLog({
          topics: [...log.topics],
          data: log.data,
        });
      } catch {
        continue;
      }
      if (!parsed || parsed.name !== expectedName) continue;
      if (!matchesExpectedLog(event, parsed)) continue;
      return log;
    }
    return null;
  }

  async function verifyEvent(event) {
    const onChainOwner = await readOwner(event.datasetId);
    if (!sameAddress(onChainOwner, event.owner)) {
      throw new VerificationError(
        "event owner is not the on-chain dataset owner"
      );
    }

    const receipt = await readReceipt(event.txHash);
    if (!receipt) {
      throw new RpcUnavailableError("transaction receipt is not available yet");
    }
    if (receipt.status !== 1) {
      throw new VerificationError("transaction reverted");
    }
    if (!sameAddress(receipt.from, event.owner)) {
      throw new VerificationError("transaction sender does not match owner");
    }
    if (Number(receipt.blockNumber) !== event.blockNumber) {
      throw new VerificationError("blockNumber does not match the receipt");
    }
    if (Number(receipt.index) !== event.transactionIndex) {
      throw new VerificationError(
        "transactionIndex does not match the receipt"
      );
    }

    const log = findExpectedLog(event, receipt);
    if (!log) {
      throw new VerificationError(
        `receipt has no matching ${EXPECTED_EVENT[event.type]} log`
      );
    }
    if (Number(log.index) !== event.logIndex) {
      throw new VerificationError("logIndex does not match the receipt");
    }
  }

  return { verifyEvent };
}
