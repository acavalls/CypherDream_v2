// Configuración y utilidades de red del dataset (contracts/client-dataset.md
// §7). Valores fijados por el plan; toda operación de red se envuelve en
// withTimeout para que la interfaz nunca espere indefinidamente (A-17).
export const PART_SIZE_BYTES = 30_000_000;
export const HEALTH_TIMEOUT_MS = 5_000;
export const PART_UPLOAD_TIMEOUT_MS = 120_000;
export const DIRECTORY_TIMEOUT_MS = 30_000;
export const PIN_TIMEOUT_MS = 120_000;
export const STAT_TIMEOUT_MS = 10_000;
export const MAX_PART_ATTEMPTS = 3;
export const RETRY_BACKOFF_MS = [1_000, 2_000, 4_000] as const;

const JITTER_RATIO = 0.25;
const NETWORK_CODES = new Set([
  "ECONNABORTED",
  "ECONNREFUSED",
  "ECONNRESET",
  "EHOSTUNREACH",
  "ENETUNREACH",
  "ENOTFOUND",
  "EAI_AGAIN",
  "EPIPE",
  "ETIMEDOUT",
  "UND_ERR_CONNECT_TIMEOUT",
  "UND_ERR_SOCKET",
]);

export class TimeoutError extends Error {
  constructor(label: string, ms: number) {
    super(`${label} timed out after ${ms} ms.`);
    this.name = "TimeoutError";
  }
}

export class CancelledError extends Error {
  constructor(label = "operation") {
    super(`${label} was cancelled.`);
    this.name = "CancelledError";
  }
}

// kubo-rpc-client throws an HTTPError whose `message` is empty for a bare 5xx
// response (the proxy answers 500 with no body). The UI must always show an
// explicit reason, so derive one from the HTTP status before falling back.
export function visibleErrorMessage(error: unknown): string {
  const message =
    error instanceof Error
      ? error.message
      : error === undefined
        ? ""
        : String(error);
  if (message.trim() !== "") {
    return message;
  }
  const response = (
    error as { response?: { status?: unknown; statusText?: unknown } } | null
  )?.response;
  if (response && typeof response.status === "number") {
    const statusText =
      typeof response.statusText === "string" && response.statusText.trim() !== ""
        ? ` ${response.statusText}`
        : "";
    return `HTTP ${response.status}${statusText}`;
  }
  const name = (error as { name?: unknown } | null)?.name;
  if (typeof name === "string" && name.trim() !== "" && name !== "Error") {
    return name;
  }
  return "Upload failed.";
}

export async function withTimeout<T>(
  operation: (signal: AbortSignal) => Promise<T>,
  ms: number,
  label: string,
  parentSignal?: AbortSignal
): Promise<T> {
  if (parentSignal?.aborted) {
    throw new CancelledError(label);
  }
  const controller = new AbortController();
  let rejectCancellation: ((reason: CancelledError) => void) | undefined;
  const cancellation = new Promise<never>((_, reject) => {
    rejectCancellation = reject;
  });
  const onParentAbort = () => {
    controller.abort(new CancelledError(label));
    rejectCancellation?.(new CancelledError(label));
  };
  parentSignal?.addEventListener("abort", onParentAbort, { once: true });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const error = new TimeoutError(label, ms);
      controller.abort(error);
      reject(error);
    }, ms);
  });
  const operationPromise = operation(controller.signal);
  operationPromise.catch(() => {});
  try {
    return await Promise.race([operationPromise, timeout, cancellation]);
  } catch (error) {
    if (parentSignal?.aborted) {
      throw new CancelledError(label);
    }
    throw error;
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
    parentSignal?.removeEventListener("abort", onParentAbort);
  }
}

export function isTransientError(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }
  if (error instanceof TimeoutError) {
    return true;
  }
  if (error instanceof CancelledError) {
    return false;
  }
  const candidate = error as {
    name?: unknown;
    status?: unknown;
    statusCode?: unknown;
    code?: unknown;
    message?: unknown;
    response?: { status?: unknown; statusCode?: unknown };
  };
  if (
    candidate.name === "AbortError" ||
    candidate.name === "CancelledError"
  ) {
    return false;
  }
  const nested = candidate.response;
  const status =
    typeof candidate.status === "number"
      ? candidate.status
      : typeof candidate.statusCode === "number"
        ? candidate.statusCode
        : typeof nested?.status === "number"
          ? nested.status
          : typeof nested?.statusCode === "number"
            ? nested.statusCode
            : undefined;
  if (status !== undefined) {
    if (status >= 500) {
      return true;
    }
    if (status >= 400) {
      return false;
    }
  }
  if (typeof candidate.code === "string" && NETWORK_CODES.has(candidate.code)) {
    return true;
  }
  const message =
    typeof candidate.message === "string"
      ? candidate.message.toLowerCase()
      : "";
  return /failed to fetch|fetch failed|load failed|network|socket|timed out|timeout|econn/.test(
    message
  );
}

export function backoffDelay(
  attempt: number,
  random: () => number = Math.random
): number {
  const index = Math.max(
    0,
    Math.min(attempt, RETRY_BACKOFF_MS.length - 1)
  );
  const base = RETRY_BACKOFF_MS[index];
  return Math.round(base + base * JITTER_RATIO * random());
}

export interface RetryOptions {
  attempts?: number;
  signal?: AbortSignal;
  random?: () => number;
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
  onRetry?: (error: unknown, attempt: number, delayMs: number) => void;
}

function defaultSleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    throw new CancelledError("retry");
  }
  return new Promise<void>((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(new CancelledError("retry"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export async function retryTransient<T>(
  operation: (attempt: number) => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const attempts = options.attempts ?? MAX_PART_ATTEMPTS;
  if (attempts < 1) {
    throw new Error("attempts must be at least 1.");
  }
  let lastError: unknown;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (options.signal?.aborted) {
      throw new CancelledError("retry");
    }
    try {
      return await operation(attempt);
    } catch (error) {
      lastError = error;
      if (!isTransientError(error) || attempt === attempts - 1) {
        throw error;
      }
      const delay = backoffDelay(attempt, options.random);
      options.onRetry?.(error, attempt + 1, delay);
      const sleep = options.sleep ?? defaultSleep;
      await sleep(delay, options.signal);
    }
  }
  throw lastError;
}
