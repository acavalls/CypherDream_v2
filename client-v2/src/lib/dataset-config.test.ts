// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CancelledError,
  HEALTH_TIMEOUT_MS,
  DIRECTORY_TIMEOUT_MS,
  MAX_PART_ATTEMPTS,
  PART_SIZE_BYTES,
  PART_UPLOAD_TIMEOUT_MS,
  PIN_TIMEOUT_MS,
  RETRY_BACKOFF_MS,
  STAT_TIMEOUT_MS,
  TimeoutError,
  backoffDelay,
  isTransientError,
  retryTransient,
  visibleErrorMessage,
  withTimeout,
} from "./dataset-config";

afterEach(() => {
  vi.useRealTimers();
});

describe("dataset-config constants (contract §7)", () => {
  it("exposes the frozen values of the dataset contract", () => {
    expect(PART_SIZE_BYTES).toBe(30_000_000);
    expect(HEALTH_TIMEOUT_MS).toBe(5_000);
    expect(PART_UPLOAD_TIMEOUT_MS).toBe(120_000);
    expect(DIRECTORY_TIMEOUT_MS).toBe(30_000);
    expect(PIN_TIMEOUT_MS).toBe(120_000);
    expect(STAT_TIMEOUT_MS).toBe(10_000);
    expect(MAX_PART_ATTEMPTS).toBe(3);
    expect(RETRY_BACKOFF_MS).toEqual([1_000, 2_000, 4_000]);
  });
});

describe("withTimeout", () => {
  it("resolves with the operation result when it finishes in time", async () => {
    const result = await withTimeout(async () => 42, 1_000, "probe");
    expect(result).toBe(42);
  });

  it("rejects with TimeoutError and aborts the operation signal", async () => {
    vi.useFakeTimers();
    let captured: AbortSignal | undefined;
    const operation = vi.fn((signal: AbortSignal) => {
      captured = signal;
      return new Promise<never>(() => {});
    });
    const promise = withTimeout(operation, 5_000, "upload");
    const assertion = expect(promise).rejects.toBeInstanceOf(TimeoutError);
    await vi.advanceTimersByTimeAsync(5_000);
    await assertion;
    expect(captured?.aborted).toBe(true);
  });

  it("rejects with CancelledError when the parent signal aborts", async () => {
    const controller = new AbortController();
    const operation = (signal: AbortSignal) =>
      new Promise<never>((_, reject) => {
        signal.addEventListener("abort", () =>
          reject(new DOMException("aborted", "AbortError"))
        );
      });
    const promise = withTimeout(
      operation,
      1_000,
      "upload",
      controller.signal
    );
    controller.abort();
    await expect(promise).rejects.toBeInstanceOf(CancelledError);
  });

  it("fails immediately when the parent signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const operation = vi.fn(async () => 1);
    await expect(
      withTimeout(operation, 1_000, "upload", controller.signal)
    ).rejects.toBeInstanceOf(CancelledError);
    expect(operation).not.toHaveBeenCalled();
  });
});

describe("isTransientError", () => {
  it("treats timeouts, network codes and 5xx as transient", () => {
    expect(isTransientError(new TimeoutError("upload", 1))).toBe(true);
    expect(isTransientError(Object.assign(new Error("boom"), { status: 503 }))).toBe(
      true
    );
    expect(
      isTransientError(Object.assign(new Error("boom"), { code: "ECONNRESET" }))
    ).toBe(true);
    expect(isTransientError(new TypeError("Failed to fetch"))).toBe(true);
    expect(
      isTransientError(
        Object.assign(new Error(""), {
          name: "HTTPError",
          response: { status: 500, statusText: "Internal Server Error" },
        })
      )
    ).toBe(true);
  });

  it("does not treat validation, 4xx or cancellation as transient", () => {
    expect(isTransientError(new Error("Seed cannot be empty."))).toBe(false);
    expect(isTransientError(Object.assign(new Error("bad"), { status: 400 }))).toBe(
      false
    );
    expect(isTransientError(new CancelledError("upload"))).toBe(false);
    expect(
      isTransientError(new DOMException("aborted", "AbortError"))
    ).toBe(false);
    expect(
      isTransientError(
        Object.assign(new Error(""), {
          name: "HTTPError",
          response: { status: 400, statusText: "Bad Request" },
        })
      )
    ).toBe(false);
  });
});

describe("visibleErrorMessage", () => {
  it("keeps a non-empty error message", () => {
    expect(visibleErrorMessage(new Error("rejected upload"))).toBe(
      "rejected upload"
    );
  });

  it("derives a message from an empty kubo-rpc-client HTTPError", () => {
    const error = Object.assign(new Error(""), {
      name: "HTTPError",
      response: { status: 500, statusText: "Internal Server Error" },
    });
    expect(visibleErrorMessage(error)).toBe("HTTP 500 Internal Server Error");
  });

  it("never returns an empty string", () => {
    expect(visibleErrorMessage(new Error(""))).toBe("Upload failed.");
    expect(visibleErrorMessage(undefined)).toBe("Upload failed.");
  });
});

describe("backoffDelay", () => {
  it("uses the base backoff sequence with bounded jitter", () => {
    expect(backoffDelay(0, () => 0)).toBe(1_000);
    expect(backoffDelay(1, () => 0)).toBe(2_000);
    expect(backoffDelay(2, () => 0)).toBe(4_000);
    const high = backoffDelay(0, () => 1);
    expect(high).toBeGreaterThan(1_000);
    expect(high).toBeLessThanOrEqual(1_250);
  });
});

describe("retryTransient", () => {
  it("retries transient failures until success and reports delays", async () => {
    const delays: number[] = [];
    let calls = 0;
    const result = await retryTransient(
      async () => {
        calls += 1;
        if (calls < 3) throw Object.assign(new Error("boom"), { status: 502 });
        return "ok";
      },
      {
        sleep: async (ms) => {
          delays.push(ms);
        },
        random: () => 0,
      }
    );
    expect(result).toBe("ok");
    expect(calls).toBe(3);
    expect(delays).toEqual([1_000, 2_000]);
  });

  it("stops after the maximum attempts", async () => {
    let calls = 0;
    await expect(
      retryTransient(
        async () => {
          calls += 1;
          throw new TimeoutError("upload", 1);
        },
        { sleep: async () => {}, random: () => 0 }
      )
    ).rejects.toBeInstanceOf(TimeoutError);
    expect(calls).toBe(MAX_PART_ATTEMPTS);
  });

  it("never retries validation errors", async () => {
    let calls = 0;
    await expect(
      retryTransient(async () => {
        calls += 1;
        throw new Error("Seed cannot be empty.");
      })
    ).rejects.toThrow("Seed cannot be empty.");
    expect(calls).toBe(1);
  });
});
