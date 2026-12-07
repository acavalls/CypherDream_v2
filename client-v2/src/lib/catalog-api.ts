import type { CatalogEvent } from "./catalog-events";

export const CATALOG_API_BASE = "/catalog-api";

export interface CatalogEventResult {
  applied: boolean;
  duplicate: boolean;
  ignored: boolean;
}

export interface IndexedDataset {
  id: string;
  owner: string;
  priceWei: string;
  active: boolean;
  metadata: Record<string, unknown>;
  stateBlock: number;
  stateLogIndex: number;
}

export class CatalogApiError extends Error {
  readonly status: number;
  readonly details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.name = "CatalogApiError";
    this.status = status;
    this.details = details;
  }
}

export async function toApiError(response: Response): Promise<CatalogApiError> {
  let message = `Catalog API request failed with status ${response.status}.`;
  let details: unknown;
  try {
    const body: unknown = await response.json();
    if (
      typeof body === "object" &&
      body !== null &&
      typeof (body as { error?: unknown }).error === "string"
    ) {
      message = (body as { error: string }).error;
    }
    details = (body as { details?: unknown } | null)?.details;
  } catch {
    // Keep the generic message when the body is not JSON.
  }
  return new CatalogApiError(response.status, message, details);
}

export async function postCatalogEvent(
  event: CatalogEvent,
  signature: string
): Promise<CatalogEventResult> {
  const response = await fetch(`${CATALOG_API_BASE}/events`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ event, signature }),
  });
  if (!response.ok) {
    throw await toApiError(response);
  }
  return (await response.json()) as CatalogEventResult;
}

export async function fetchIndexedDataset(
  id: string
): Promise<IndexedDataset | null> {
  const response = await fetch(
    `${CATALOG_API_BASE}/datasets/${encodeURIComponent(id)}`
  );
  if (response.status === 404) return null;
  if (!response.ok) {
    throw await toApiError(response);
  }
  return (await response.json()) as IndexedDataset;
}

export async function fetchCatalogHealth(): Promise<boolean> {
  const response = await fetch(`${CATALOG_API_BASE}/health`);
  if (!response.ok) return false;
  const body = (await response.json()) as { ok?: unknown };
  return body.ok === true;
}

export function isRetryableApiError(error: unknown): boolean {
  return error instanceof CatalogApiError && error.status === 503;
}
