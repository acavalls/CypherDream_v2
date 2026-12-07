import { describe, expect, it } from "vitest";
import abi from "./marketplace-abi.json";

// S-09 (P12): the modern contract no longer exposes destruction. The client
// ABI must match the on-chain surface.

const functions = (abi as Array<{ type: string; name?: string }>)
  .filter((entry) => entry.type === "function")
  .map((entry) => entry.name);

describe("marketplace ABI (S-09, P12)", () => {
  it("keeps the emergency pause operations", () => {
    expect(functions).toContain("pause");
    expect(functions).toContain("unpause");
    expect(functions).toContain("paused");
  });

  it("does not expose destroy nor destroyAndSend", () => {
    expect(functions).not.toContain("destroy");
    expect(functions).not.toContain("destroyAndSend");
  });
});
