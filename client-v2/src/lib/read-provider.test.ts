import { describe, expect, it, vi, afterEach } from "vitest";
import { DEFAULT_READ_RPC_URL, readRpcUrl } from "./read-provider";

// S-09 (research R4): the read-only provider uses VITE_RPC_URL when set and
// falls back to the local Hardhat RPC otherwise.

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("read-only provider (S-09)", () => {
  it("defaults to the local Hardhat RPC", () => {
    vi.stubEnv("VITE_RPC_URL", "");
    expect(readRpcUrl()).toBe(DEFAULT_READ_RPC_URL);
  });

  it("honours VITE_RPC_URL when configured", () => {
    vi.stubEnv("VITE_RPC_URL", "http://rpc.example:8545");
    expect(readRpcUrl()).toBe("http://rpc.example:8545");
  });
});
