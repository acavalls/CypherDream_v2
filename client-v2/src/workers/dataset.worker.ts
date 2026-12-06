// Web Worker de cifrado por parte (contracts/client-dataset.md §6, FR-011).
// Importa la clave en "init", cifra una parte por mensaje y no retiene
// contenido entre partes. Los buffers se transfieren (zero-copy).
import {
  buildNonce,
  encryptPart,
  importKeyRaw,
} from "../lib/dataset-crypto";

export interface WorkerInitMessage {
  type: "init";
  keyRaw: ArrayBuffer;
  ivBase: ArrayBuffer;
}

export interface WorkerPartMessage {
  type: "part";
  index: number;
  buffer: ArrayBuffer;
}

export interface WorkerCancelMessage {
  type: "cancel";
}

export type WorkerRequest =
  | WorkerInitMessage
  | WorkerPartMessage
  | WorkerCancelMessage;

export type WorkerResponse =
  | { type: "ready" }
  | { type: "part"; index: number; ciphertext: ArrayBuffer }
  | { type: "error"; message: string }
  | { type: "cancelled" };

interface WorkerPort {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
  postMessage(message: WorkerResponse, transfer?: Transferable[]): void;
}

const port = self as unknown as WorkerPort;

let key: CryptoKey | null = null;
let ivBase: Uint8Array | null = null;
let cancelled = false;

async function handle(message: WorkerRequest): Promise<void> {
  switch (message.type) {
    case "init": {
      key = await importKeyRaw(new Uint8Array(message.keyRaw));
      ivBase = new Uint8Array(message.ivBase);
      cancelled = false;
      port.postMessage({ type: "ready" });
      return;
    }
    case "part": {
      if (cancelled) {
        port.postMessage({ type: "cancelled" });
        return;
      }
      if (!key || !ivBase) {
        throw new Error("Dataset worker is not initialised.");
      }
      const nonce = buildNonce(ivBase, message.index);
      const ciphertext = await encryptPart(
        key,
        nonce,
        new Uint8Array(message.buffer)
      );
      const output = ciphertext.buffer as ArrayBuffer;
      port.postMessage(
        { type: "part", index: message.index, ciphertext: output },
        [output]
      );
      return;
    }
    case "cancel": {
      cancelled = true;
      key = null;
      ivBase = null;
      port.postMessage({ type: "cancelled" });
      return;
    }
    default: {
      throw new Error("Unknown dataset worker message.");
    }
  }
}

port.onmessage = (event: MessageEvent<WorkerRequest>) => {
  void handle(event.data).catch((error: unknown) => {
    port.postMessage({
      type: "error",
      message: error instanceof Error ? error.message : String(error),
    });
  });
};
