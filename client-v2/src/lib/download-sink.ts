// Streaming download sink for S-05 (FR-015, A-19).
//
// Uses native-file-system-adapter: the native File System Access API where
// it exists (Chromium) and a self-hosted Service Worker elsewhere (SSE
// research §4). The adapter falls back to constructing a Blob in memory
// when neither is available; we detect that and warn the user.
import { showSaveFilePicker } from "native-file-system-adapter";

export const SINK_METHODS = [
  "native",
  "sw-transferable-stream",
  "sw-message-channel",
  "constructing-blob",
] as const;

export type SinkMethod = (typeof SINK_METHODS)[number];

export interface DownloadSink {
  method: SinkMethod;
  usesMemoryFallback: boolean;
  write(chunk: Uint8Array): Promise<void>;
  close(): Promise<void>;
  abort(reason?: unknown): Promise<void>;
}

export interface SinkWriterLike {
  write(chunk: Uint8Array): Promise<void>;
  close(): Promise<void>;
  abort(reason?: unknown): Promise<void>;
}

export interface SinkHandleLike {
  createWritable(options?: {
    keepExistingData?: boolean;
  }): Promise<{ getWriter(): SinkWriterLike }>;
}

export interface DownloadSinkOptions {
  suggestedName: string;
}

export interface DownloadSinkDeps {
  picker?: (options: unknown) => Promise<SinkHandleLike>;
  detectMethod?: () => Promise<SinkMethod>;
}

async function serviceWorkerAvailable(): Promise<boolean> {
  const container = (
    globalThis as {
      navigator?: {
        serviceWorker?: {
          getRegistration?: () => Promise<{ active?: unknown } | undefined>;
        };
      };
    }
  ).navigator?.serviceWorker;
  if (!container || typeof container.getRegistration !== "function") {
    return false;
  }
  try {
    const registration = await container.getRegistration();
    return Boolean(registration?.active);
  } catch {
    return false;
  }
}

/**
 * Pick the effective sink method. The order mirrors SINK_METHODS; the
 * adapter itself decides between native and the Service Worker, while a
 * missing worker means the whole file is assembled in memory.
 */
export async function detectSinkMethod(): Promise<SinkMethod> {
  const hasNative =
    typeof (globalThis as { showSaveFilePicker?: unknown })
      .showSaveFilePicker === "function";
  if (hasNative) {
    return "native";
  }
  if (await serviceWorkerAvailable()) {
    // native-file-system-adapter v3 streams to its own worker through a
    // MessageChannel (no remote man-in-the-middle).
    return "sw-message-channel";
  }
  return "constructing-blob";
}

export function downloadSinkWarning(method: SinkMethod): string | null {
  if (method !== "constructing-blob") {
    return null;
  }
  return "This browser cannot stream the download to disk, so the file is assembled in memory. Use Chromium or enable the service worker for large datasets.";
}

export async function createDownloadSink(
  options: DownloadSinkOptions,
  deps: DownloadSinkDeps = {}
): Promise<DownloadSink> {
  const method = deps.detectMethod
    ? await deps.detectMethod()
    : await detectSinkMethod();
  const picker = deps.picker ?? showSaveFilePicker;
  const pickerOptions = {
    suggestedName: options.suggestedName,
    _preferredMethods: [...SINK_METHODS],
  } as unknown as Parameters<typeof showSaveFilePicker>[0];

  const handle = await picker(pickerOptions);
  const stream = await handle.createWritable();
  const writer = stream.getWriter();

  return {
    method,
    usesMemoryFallback: method === "constructing-blob",
    write: (chunk) => writer.write(chunk),
    close: () => writer.close(),
    abort: (reason) =>
      typeof writer.abort === "function"
        ? writer.abort(reason)
        : Promise.resolve(),
  };
}
