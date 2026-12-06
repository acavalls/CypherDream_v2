import { useState } from "react";
import type { BrowserProvider } from "ethers";
import { useSession } from "@/session";
import { createContract } from "@/lib/contract";
import { createKuboClient, type KuboClient } from "@/lib/kubo-client";
import { decryptWithPrivateKey } from "@/lib/delivery-crypto";
import {
  downloadDataset,
  type DownloadDatasetDeps,
  type DownloadDatasetResult,
  type DownloadProgress,
  type DownloadStatus,
} from "@/lib/dataset-download";
import { visibleErrorMessage } from "@/lib/delivery-config";

// S-05 buyer download (FR-012/FR-015, A-19). Reads the on-chain delivery
// from the contract, decrypts the IV and the key with the buyer's private
// key (memory only) and streams the decrypted dataset to disk. The same
// flow works for active and closed purchases as long as the delivery
// exists; the component decides when to offer it.

const IV_BYTES = 16;
const KEY_BYTES = 32;

export interface BuyerDownloadInput {
  id: string;
  fileName: string;
  privateKeyHex: string;
}

interface DeliveryReadContract {
  getEncryptedIV(buyer: string, id: string): Promise<string>;
  getEncryptedKey(buyer: string, id: string): Promise<string>;
}

export interface BuyerDownloadDeps {
  kubo?: Pick<KuboClient, "readFile">;
  sinkFactory?: DownloadDatasetDeps["sinkFactory"];
  downloader?: typeof downloadDataset;
  decrypt?: typeof decryptWithPrivateKey;
  readContract?: (provider: BrowserProvider) => DeliveryReadContract;
}

export type BuyerDownloadPhase = "idle" | DownloadStatus;

export interface BuyerDownloadController {
  status: BuyerDownloadPhase;
  progress: DownloadProgress | null;
  error: string | null;
  result: DownloadDatasetResult | null;
  isRunning: boolean;
  start(input: BuyerDownloadInput): Promise<DownloadDatasetResult>;
  reset(): void;
}

function assertLength(bytes: Uint8Array, expected: number, label: string) {
  if (!(bytes instanceof Uint8Array) || bytes.length !== expected) {
    throw new Error(`The decrypted delivery ${label} is not ${expected} bytes.`);
  }
}

export function useBuyerDownload(
  deps: BuyerDownloadDeps = {}
): BuyerDownloadController {
  const session = useSession();
  const [status, setStatus] = useState<BuyerDownloadPhase>("idle");
  const [progress, setProgress] = useState<DownloadProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DownloadDatasetResult | null>(null);

  const reset = () => {
    setStatus("idle");
    setProgress(null);
    setError(null);
    setResult(null);
  };

  const start = async (
    input: BuyerDownloadInput
  ): Promise<DownloadDatasetResult> => {
    setProgress(null);
    setError(null);
    setResult(null);
    setStatus("preparing");

    try {
      if (!session.account || !session.provider) {
        throw new Error("Connect a wallet to download this dataset.");
      }

      const readContract =
        deps.readContract ??
        ((provider: BrowserProvider) =>
          createContract(provider) as unknown as DeliveryReadContract);
      const contract = readContract(session.provider as BrowserProvider);
      const [encryptedIV, encryptedKey] = await Promise.all([
        contract.getEncryptedIV(session.account, input.id),
        contract.getEncryptedKey(session.account, input.id),
      ]);
      if (!String(encryptedIV) || !String(encryptedKey)) {
        throw new Error(
          "The seller has not delivered the keys for this dataset yet."
        );
      }

      const decrypt = deps.decrypt ?? decryptWithPrivateKey;
      const ivBase = await decrypt(input.privateKeyHex, String(encryptedIV));
      const key = await decrypt(input.privateKeyHex, String(encryptedKey));
      assertLength(ivBase, IV_BYTES, "IV");
      assertLength(key, KEY_BYTES, "key");

      const downloader = deps.downloader ?? downloadDataset;
      const kubo = deps.kubo ?? createKuboClient();
      const output = await downloader(
        { datasetId: input.id, key, ivBase, fileName: input.fileName },
        { kubo, sinkFactory: deps.sinkFactory },
        {
          onProgress: setProgress,
          onStatus: setStatus,
        }
      );

      setResult(output);
      setStatus("completed");
      return output;
    } catch (caught) {
      const message = visibleErrorMessage(caught);
      setError(message);
      setStatus("failed");
      throw caught instanceof Error ? caught : new Error(message);
    }
  };

  const isRunning =
    status === "preparing" ||
    status === "downloading" ||
    status === "decrypting" ||
    status === "writing";

  return { status, progress, error, result, isRunning, start, reset };
}
