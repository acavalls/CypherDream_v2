import { afterEach, describe, expect, it, vi } from "vitest";
import type { CatalogEvent } from "./catalog-events";
import { SEX_CODES } from "./catalog-metadata";
import { hashMetadata } from "./catalog-events";
import {
  CatalogApiError,
  fetchCatalogHealth,
  fetchIndexedDataset,
  isRetryableApiError,
  postCatalogEvent,
} from "./catalog-api";

const METADATA = {
  schemaVersion: "1.0",
  type: "genomics",
  format: "VCF",
  sex: SEX_CODES[0],
} as const;

const EVENT: CatalogEvent = {
  idempotencyKey: "11111111-1111-4111-8111-111111111111",
  type: "PUBLISHED",
  datasetId: `0x${"11".repeat(32)}`,
  owner: `0x${"ab".repeat(20)}`,
  priceWei: "70000000000000000",
  active: true,
  metadata: METADATA,
  metadataHash: hashMetadata(METADATA as CatalogEvent["metadata"]),
  blockNumber: 42,
  transactionIndex: 3,
  logIndex: 7,
  txHash: `0x${"22".repeat(32)}`,
};

function jsonResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as unknown as Response;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("postCatalogEvent", () => {
  it("posts the event and signature and returns the result", async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValue(
        jsonResponse(200, { applied: true, duplicate: false, ignored: false })
      );
    vi.stubGlobal("fetch", mockFetch);

    const result = await postCatalogEvent(EVENT, "0xsig");
    expect(result).toEqual({
      applied: true,
      duplicate: false,
      ignored: false,
    });

    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe("/catalog-api/events");
    expect(init.method).toBe("POST");
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(JSON.parse(init.body)).toEqual({
      event: EVENT,
      signature: "0xsig",
    });
  });

  it("throws a CatalogApiError with status and message on 400", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(400, {
          error: "invalid event",
          details: ["event.priceWei must be a decimal string"],
        })
      )
    );

    await expect(postCatalogEvent(EVENT, "0xsig")).rejects.toMatchObject({
      name: "CatalogApiError",
      status: 400,
      message: "invalid event",
    });
  });

  it("flags a 503 as retryable", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse(503, { error: "RPC down" }))
    );

    const error = await postCatalogEvent(EVENT, "0xsig").catch((e) => e);
    expect(error).toBeInstanceOf(CatalogApiError);
    expect(isRetryableApiError(error)).toBe(true);
  });
});

describe("fetchIndexedDataset", () => {
  it("returns null when the dataset is not indexed", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(404, {})));
    await expect(fetchIndexedDataset(EVENT.datasetId)).resolves.toBeNull();
  });

  it("returns the indexed dataset on success", async () => {
    const dataset = {
      id: EVENT.datasetId,
      owner: EVENT.owner,
      priceWei: EVENT.priceWei,
      active: true,
      metadata: METADATA,
      stateBlock: 42,
      stateLogIndex: 7,
    };
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(jsonResponse(200, dataset))
    );
    await expect(fetchIndexedDataset(EVENT.datasetId)).resolves.toEqual(
      dataset
    );
  });
});

describe("fetchCatalogHealth", () => {
  it("returns true only when ok is true", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(200, { ok: true })));
    await expect(fetchCatalogHealth()).resolves.toBe(true);

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(500, {})));
    await expect(fetchCatalogHealth()).resolves.toBe(false);
  });
});
