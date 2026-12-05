import { describe, expect, it } from "vitest";
import { normalizeDatasetId } from "./identifier";

const ID = `0x${"ab".repeat(32)}`;

describe("normalizeDatasetId", () => {
  it("accepts a 32-byte identifier and lowercases it", () => {
    expect(normalizeDatasetId(ID.toUpperCase().replace("0X", "0x"))).toBe(ID);
    expect(normalizeDatasetId(`  ${ID}  `)).toBe(ID);
  });

  it("rejects a missing prefix or the wrong length", () => {
    expect(() => normalizeDatasetId("ab".repeat(32))).toThrow(
      "Dataset ID must be 0x followed by 64 hex characters."
    );
    expect(() => normalizeDatasetId("0x1234")).toThrow(
      "Dataset ID must be 0x followed by 64 hex characters."
    );
  });

  it("rejects non-hex characters", () => {
    expect(() => normalizeDatasetId(`0x${"zz".repeat(32)}`)).toThrow(
      "Dataset ID must be 0x followed by 64 hex characters."
    );
  });

  it("rejects an all-zero identifier", () => {
    expect(() => normalizeDatasetId(`0x${"0".repeat(64)}`)).toThrow(
      "Dataset ID cannot be all zeros."
    );
  });
});
