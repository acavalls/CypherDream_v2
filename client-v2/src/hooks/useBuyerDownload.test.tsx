import { renderHook, act } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BuyerDownloadDeps } from "./useBuyerDownload";

vi.mock("@/session", () => ({ useSession: vi.fn() }));
vi.mock("@/lib/contract", () => ({
  createContract: vi.fn(),
  createSignedContract: vi.fn(),
}));
vi.mock("@/lib/delivery-crypto", () => ({
  decryptWithPrivateKey: vi.fn(),
}));
vi.mock("@/lib/dataset-download", () => ({
  downloadDataset: vi.fn(),
}));
vi.mock("@/lib/kubo-client", () => ({
  createKuboClient: vi.fn(),
}));

import { useSession } from "@/session";
import { decryptWithPrivateKey } from "@/lib/delivery-crypto";
import { downloadDataset } from "@/lib/dataset-download";
import { useBuyerDownload } from "./useBuyerDownload";

const BUYER = `0x${"cd".repeat(20)}`;
const ID = `0x${"11".repeat(32)}`;
const PRIVATE_KEY = `0x${"99".repeat(32)}`;
const RESULT = {
  partCount: 2,
  plaintextBytes: 10,
  bytesWritten: 10,
  method: "native" as const,
  usesMemoryFallback: false,
  warning: null,
};

function session(overrides: Record<string, unknown> = {}) {
  return {
    state: "connected",
    message: null,
    provider: {},
    signer: {},
    account: BUYER,
    canWrite: true,
    retry: vi.fn(),
    ...overrides,
  } as unknown as ReturnType<typeof useSession>;
}

function deps(): BuyerDownloadDeps {
  const readContract = {
    getEncryptedIV: vi.fn().mockResolvedValue("encIV"),
    getEncryptedKey: vi.fn().mockResolvedValue("encKey"),
  };
  return {
    kubo: { readFile: vi.fn() },
    decrypt: vi.mocked(decryptWithPrivateKey),
    downloader: vi.mocked(downloadDataset),
    readContract: () => readContract,
  } as unknown as BuyerDownloadDeps;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useSession).mockReturnValue(session());
  vi.mocked(decryptWithPrivateKey).mockImplementation(
    async (_privateKey, envelope) =>
      envelope === "encIV" ? new Uint8Array(16) : new Uint8Array(32)
  );
  vi.mocked(downloadDataset).mockResolvedValue(RESULT);
});

describe("useBuyerDownload (S-05 US4)", () => {
  it("decrypts the delivery and downloads the dataset", async () => {
    const options = deps();
    const { result } = renderHook(() => useBuyerDownload(options));

    await act(async () => {
      await result.current.start({
        id: ID,
        fileName: "dataset.bin",
        privateKeyHex: PRIVATE_KEY,
      });
    });

    const contract = (
      options.readContract as unknown as () => {
        getEncryptedIV: ReturnType<typeof vi.fn>;
        getEncryptedKey: ReturnType<typeof vi.fn>;
      }
    )();
    expect(contract.getEncryptedIV).toHaveBeenCalledWith(BUYER, ID);
    expect(contract.getEncryptedKey).toHaveBeenCalledWith(BUYER, ID);
    expect(decryptWithPrivateKey).toHaveBeenCalledWith(PRIVATE_KEY, "encIV");
    expect(decryptWithPrivateKey).toHaveBeenCalledWith(PRIVATE_KEY, "encKey");

    expect(downloadDataset).toHaveBeenCalledTimes(1);
    const [input, downloadDeps] = vi.mocked(downloadDataset).mock.calls[0];
    expect(input.datasetId).toBe(ID);
    expect(input.fileName).toBe("dataset.bin");
    expect(input.key).toEqual(new Uint8Array(32));
    expect(input.ivBase).toEqual(new Uint8Array(16));
    expect(downloadDeps.kubo).toBe(options.kubo);

    expect(result.current.status).toBe("completed");
    expect(result.current.result).toEqual(RESULT);
  });

  it("refuses when the seller has not delivered the keys yet", async () => {
    const readContract = {
      getEncryptedIV: vi.fn().mockResolvedValue(""),
      getEncryptedKey: vi.fn().mockResolvedValue(""),
    };
    const options = { ...deps(), readContract: () => readContract };
    const { result } = renderHook(() => useBuyerDownload(options));

    await act(async () => {
      await expect(
        result.current.start({
          id: ID,
          fileName: "dataset.bin",
          privateKeyHex: PRIVATE_KEY,
        })
      ).rejects.toThrow(/not delivered/i);
    });

    expect(downloadDataset).not.toHaveBeenCalled();
    expect(result.current.status).toBe("failed");
  });

  it("keeps the private key out of the exposed state", async () => {
    const { result } = renderHook(() => useBuyerDownload(deps()));

    await act(async () => {
      await result.current.start({
        id: ID,
        fileName: "dataset.bin",
        privateKeyHex: PRIVATE_KEY,
      });
    });

    const exposed = JSON.stringify({
      status: result.current.status,
      progress: result.current.progress,
      error: result.current.error,
      result: result.current.result,
    });
    expect(exposed).not.toContain(PRIVATE_KEY);
    expect(decryptWithPrivateKey).toHaveBeenCalledWith(PRIVATE_KEY, "encIV");
  });

  it("surfaces a download failure as a visible error", async () => {
    vi.mocked(downloadDataset).mockRejectedValue(new Error("Kubo is down"));
    const { result } = renderHook(() => useBuyerDownload(deps()));

    await act(async () => {
      await expect(
        result.current.start({
          id: ID,
          fileName: "dataset.bin",
          privateKeyHex: PRIVATE_KEY,
        })
      ).rejects.toThrow(/Kubo is down/);
    });

    expect(result.current.status).toBe("failed");
    expect(result.current.error).toMatch(/Kubo is down/);
  });
});
