import { Interface, type TransactionReceipt } from "ethers";
import abi from "./marketplace-abi.json";
import { CONTRACT_ADDRESS } from "./contract";
import type { CatalogEventType } from "./catalog-events";
import type { OrderFields } from "./outbox";

const iface = new Interface(abi);

export const RECEIPT_EVENT: Record<CatalogEventType, string> = {
  PUBLISHED: "DatasetRegistered",
  REACTIVATED: "DatasetRegistered",
  PRICE_UPDATED: "PriceUpdated",
  REMOVED: "DatasetRemoved",
};

export function orderFromReceipt(
  receipt: TransactionReceipt,
  type: CatalogEventType,
  datasetId: string,
  contractAddress: string = CONTRACT_ADDRESS
): OrderFields {
  const expected = RECEIPT_EVENT[type];
  for (const log of receipt.logs) {
    if (
      contractAddress &&
      log.address.toLowerCase() !== contractAddress.toLowerCase()
    ) {
      continue;
    }
    let parsed;
    try {
      parsed = iface.parseLog({ topics: [...log.topics], data: log.data });
    } catch {
      continue;
    }
    if (!parsed || parsed.name !== expected) continue;
    const logDatasetId = parsed.args.DatasetId as string | undefined;
    if (
      logDatasetId &&
      logDatasetId.toLowerCase() !== datasetId.toLowerCase()
    ) {
      continue;
    }
    return {
      txHash: receipt.hash,
      blockNumber: Number(receipt.blockNumber),
      transactionIndex: Number(receipt.index),
      logIndex: Number(log.index),
    };
  }
  throw new Error(`Receipt has no ${expected} log for ${datasetId}.`);
}
