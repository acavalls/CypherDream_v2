import { useCallback, useEffect, useRef, useState } from "react";
import { createClusterClient } from "@/lib/cluster-client";
import { CancelledError, visibleErrorMessage } from "@/lib/dataset-config";
import {
  cancelJob as cancelStoredJob,
  confirmKeysSaved as confirmStoredJob,
  publishDataset,
  type DatasetEncryptor,
  type ProgressEvent,
  type PublishDatasetDeps,
  type PublishStep1Result,
} from "@/lib/dataset-pipeline";
import { IndexedDbJobStore, type JobStatus } from "@/lib/job-store";
import { createKuboClient } from "@/lib/kubo-client";
import type {
  WorkerRequest,
  WorkerResponse,
} from "@/workers/dataset.worker";

interface WorkerEncryptor extends DatasetEncryptor {
  terminate(): void;
}

// Adapter between the pipeline and the module Web Worker. It never transfers
// the key/IV buffers from the main thread (they are still needed to show the
// result); part buffers are transferred zero-copy.
export function createWorkerEncryptor(): WorkerEncryptor {
  const worker = new Worker(
    new URL("../workers/dataset.worker.ts", import.meta.url),
    { type: "module" }
  );
  const pending = new Map<
    number,
    { resolve: (payload: Uint8Array) => void; reject: (error: Error) => void }
  >();
  let ready:
    | { resolve: () => void; reject: (error: Error) => void }
    | null = null;

  worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
    const message = event.data;
    switch (message.type) {
      case "ready": {
        ready?.resolve();
        ready = null;
        break;
      }
      case "part": {
        const entry = pending.get(message.index);
        if (entry) {
          pending.delete(message.index);
          entry.resolve(new Uint8Array(message.ciphertext));
        }
        break;
      }
      case "error": {
        const error = new Error(message.message);
        ready?.reject(error);
        ready = null;
        for (const entry of pending.values()) {
          entry.reject(error);
        }
        pending.clear();
        break;
      }
      case "cancelled": {
        const error = new CancelledError("worker");
        ready?.reject(error);
        ready = null;
        for (const entry of pending.values()) {
          entry.reject(error);
        }
        pending.clear();
        break;
      }
    }
  };

  return {
    init(keyRaw, ivBase) {
      return new Promise<void>((resolve, reject) => {
        ready = { resolve, reject };
        const request: WorkerRequest = {
          type: "init",
          keyRaw: keyRaw.slice().buffer,
          ivBase: ivBase.slice().buffer,
        };
        worker.postMessage(request);
      });
    },
    encrypt(index, plaintext) {
      return new Promise<Uint8Array>((resolve, reject) => {
        pending.set(index, { resolve, reject });
        const buffer = plaintext.buffer as ArrayBuffer;
        const request: WorkerRequest = { type: "part", index, buffer };
        worker.postMessage(request, [buffer]);
      });
    },
    terminate() {
      worker.terminate();
    },
  };
}

export interface DatasetPublishJobController {
  status: JobStatus;
  progress: ProgressEvent | null;
  error: string | null;
  result: PublishStep1Result | null;
  isRunning: boolean;
  start(file: File, seed: string): Promise<void>;
  retry(): Promise<void>;
  cancel(): void;
  reset(): void;
  confirmKeysSaved(): Promise<void>;
}

export interface UseDatasetPublishJobOptions {
  dependencies?: PublishDatasetDeps;
  partSizeBytes?: number;
}

const RUNNING: JobStatus[] = [
  "preparing",
  "encrypting",
  "uploading",
  "anchoring",
];

export function useDatasetPublishJob(
  options: UseDatasetPublishJobOptions = {}
): DatasetPublishJobController {
  const [status, setStatus] = useState<JobStatus>("idle");
  const [progress, setProgress] = useState<ProgressEvent | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PublishStep1Result | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<{ file: File; seed: string } | null>(null);
  const defaultDepsRef = useRef<PublishDatasetDeps | null>(null);

  const resolveDeps = useCallback((): PublishDatasetDeps => {
    if (options.dependencies) {
      return options.dependencies;
    }
    if (!defaultDepsRef.current) {
      defaultDepsRef.current = {
        store: new IndexedDbJobStore(),
        kubo: createKuboClient(),
        cluster: createClusterClient(),
        encryptor: createWorkerEncryptor(),
      };
    }
    return defaultDepsRef.current;
  }, [options.dependencies]);

  const start = useCallback(
    async (file: File, seed: string): Promise<void> => {
      inputRef.current = { file, seed };
      const controller = new AbortController();
      abortRef.current = controller;
      setError(null);
      setResult(null);
      setProgress(null);
      setStatus("preparing");
      try {
        const output = await publishDataset(
          {
            file,
            seed,
            partSizeBytes: options.partSizeBytes,
          },
          resolveDeps(),
          {
            onProgress: setProgress,
            onStatus: setStatus,
            onError: (event) => setError(event.message),
          },
          controller.signal
        );
        setResult(output);
        setStatus("awaiting_key_confirmation");
      } catch (caught) {
        if (controller.signal.aborted || caught instanceof CancelledError) {
          setStatus("cancelled");
        } else {
          setError(visibleErrorMessage(caught));
          setStatus("failed");
        }
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
      }
    },
    [options.partSizeBytes, resolveDeps]
  );

  const retry = useCallback(async (): Promise<void> => {
    const input = inputRef.current;
    if (input) {
      await start(input.file, input.seed);
    }
  }, [start]);

  const cancel = useCallback((): void => {
    abortRef.current?.abort();
  }, []);

  const confirmKeysSaved = useCallback(async (): Promise<void> => {
    if (!result) {
      return;
    }
    await confirmStoredJob(result.jobId, resolveDeps());
    setResult({ ...result, keyHex: "", ivBaseHex: "" });
    setStatus("completed");
  }, [result, resolveDeps]);

  const reset = useCallback((): void => {
    abortRef.current?.abort();
    inputRef.current = null;
    setStatus("idle");
    setProgress(null);
    setError(null);
    setResult(null);
  }, []);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      const deps = defaultDepsRef.current;
      if (deps) {
        const encryptor = deps.encryptor as Partial<WorkerEncryptor>;
        encryptor.terminate?.();
      }
    };
  }, []);

  return {
    status,
    progress,
    error,
    result,
    isRunning: RUNNING.includes(status),
    start,
    retry,
    cancel,
    reset,
    confirmKeysSaved,
  };
}

// Re-exported for callers that want to drop a completed job explicitly.
export { cancelStoredJob };
