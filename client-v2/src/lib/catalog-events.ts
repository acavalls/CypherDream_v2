import type { DatasetMetadata } from "./catalog-metadata";

export {
  hashMetadata,
  stableStringify,
} from "./catalog-metadata";

export type CatalogEventType =
  | "PUBLISHED"
  | "REACTIVATED"
  | "PRICE_UPDATED"
  | "REMOVED";

export interface CatalogEvent {
  idempotencyKey: string;
  type: CatalogEventType;
  datasetId: string;
  owner: string;
  priceWei: string;
  active: boolean;
  metadata: DatasetMetadata | null;
  metadataHash: string;
  blockNumber: number;
  transactionIndex: number;
  logIndex: number;
  txHash: string;
}

export interface MessageSigner {
  signMessage(message: string): Promise<string>;
}

export function canonicalEvent(event: CatalogEvent): string {
  return [
    "cypherdream-catalog-v1",
    `idempotencyKey:${event.idempotencyKey}`,
    `type:${event.type}`,
    `datasetId:${event.datasetId}`,
    `owner:${event.owner}`,
    `priceWei:${event.priceWei}`,
    `active:${event.active ? "true" : "false"}`,
    `metadataHash:${event.metadataHash}`,
    `blockNumber:${event.blockNumber}`,
    `transactionIndex:${event.transactionIndex}`,
    `logIndex:${event.logIndex}`,
    `txHash:${event.txHash}`,
  ].join("\n");
}

export async function signCatalogEvent(
  signer: MessageSigner,
  event: CatalogEvent
): Promise<string> {
  return signer.signMessage(canonicalEvent(event));
}
