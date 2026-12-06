import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("native-file-system-adapter", () => ({
  showSaveFilePicker: vi.fn(),
}));

import { showSaveFilePicker } from "native-file-system-adapter";
import {
  SINK_METHODS,
  createDownloadSink,
  detectSinkMethod,
  downloadSinkWarning,
} from "./download-sink";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("download sink (FR-015, research §4)", () => {
  it("keeps the documented preference order", () => {
    expect([...SINK_METHODS]).toEqual([
      "native",
      "sw-transferable-stream",
      "sw-message-channel",
      "constructing-blob",
    ]);
  });

  it("detects the native file picker when available", async () => {
    vi.stubGlobal("showSaveFilePicker", vi.fn());
    expect(await detectSinkMethod()).toBe("native");
  });

  it("detects the self-hosted service worker", async () => {
    vi.stubGlobal("showSaveFilePicker", undefined);
    vi.stubGlobal("navigator", {
      serviceWorker: {
        getRegistration: vi.fn().mockResolvedValue({ active: {} }),
      },
    });
    expect(await detectSinkMethod()).toBe("sw-message-channel");
  });

  it("falls back to an in-memory blob without native API or worker", async () => {
    vi.stubGlobal("showSaveFilePicker", undefined);
    vi.stubGlobal("navigator", {});
    expect(await detectSinkMethod()).toBe("constructing-blob");
    expect(downloadSinkWarning("constructing-blob")).toMatch(/in memory/i);
    expect(downloadSinkWarning("native")).toBeNull();
  });

  it("asks the picker for the preferred methods and forwards writes", async () => {
    const writer = {
      write: vi.fn().mockResolvedValue(undefined),
      close: vi.fn().mockResolvedValue(undefined),
      abort: vi.fn().mockResolvedValue(undefined),
    };
    const handle = {
      createWritable: vi
        .fn()
        .mockResolvedValue({ getWriter: () => writer }),
    };
    vi.mocked(showSaveFilePicker).mockResolvedValue(handle as never);

    const sink = await createDownloadSink(
      { suggestedName: "dataset.bin" },
      { detectMethod: async () => "native" }
    );

    expect(showSaveFilePicker).toHaveBeenCalledWith(
      expect.objectContaining({
        suggestedName: "dataset.bin",
        _preferredMethods: [...SINK_METHODS],
      })
    );
    expect(sink.method).toBe("native");
    expect(sink.usesMemoryFallback).toBe(false);

    await sink.write(new Uint8Array([1, 2, 3]));
    await sink.close();
    expect(writer.write).toHaveBeenCalledWith(new Uint8Array([1, 2, 3]));
    expect(writer.close).toHaveBeenCalledTimes(1);
  });

  it("reports the memory fallback for a blob sink", async () => {
    const writer = {
      write: vi.fn().mockResolvedValue(undefined),
      close: vi.fn().mockResolvedValue(undefined),
    };
    const handle = {
      createWritable: vi.fn().mockResolvedValue({ getWriter: () => writer }),
    };
    vi.mocked(showSaveFilePicker).mockResolvedValue(handle as never);

    const sink = await createDownloadSink(
      { suggestedName: "dataset.bin" },
      { detectMethod: async () => "constructing-blob" }
    );
    expect(sink.usesMemoryFallback).toBe(true);
    await sink.abort();
    expect(writer.close).not.toHaveBeenCalled();
  });
});
