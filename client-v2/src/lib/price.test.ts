import { describe, expect, it } from "vitest";
import { formatWeiToEth, parseEthToWei } from "./price";

// S-02 (spec 014): exact ETH->wei conversion (A-23) and empty price
// rejection (A-42); zero is a legitimate price (P9).

describe("parseEthToWei", () => {
  it("converts 0.07 ETH exactly (A-23)", () => {
    expect(parseEthToWei("0.07")).toBe(70_000_000_000_000_000n);
  });

  it("converts 8.2 ETH exactly (A-23)", () => {
    expect(parseEthToWei("8.2")).toBe(8_200_000_000_000_000_000n);
  });

  it("converts 2.05 ETH exactly (A-23)", () => {
    expect(parseEthToWei("2.05")).toBe(2_050_000_000_000_000_000n);
  });

  it("accepts zero as a valid price (P9)", () => {
    expect(parseEthToWei("0")).toBe(0n);
    expect(parseEthToWei("0.0")).toBe(0n);
  });

  it("accepts amounts with up to 18 decimals", () => {
    expect(parseEthToWei("1")).toBe(1_000_000_000_000_000_000n);
    expect(parseEthToWei("1.000000000000000001")).toBe(
      1_000_000_000_000_000_001n
    );
  });

  it("accepts a leading dot and trims whitespace", () => {
    expect(parseEthToWei(".5")).toBe(500_000_000_000_000_000n);
    expect(parseEthToWei(" 1.5 ")).toBe(1_500_000_000_000_000_000n);
  });

  it("rejects an empty price (A-42)", () => {
    expect(() => parseEthToWei("")).toThrow("Price cannot be empty.");
    expect(() => parseEthToWei("   ")).toThrow("Price cannot be empty.");
  });

  it("rejects more than 18 decimals", () => {
    expect(() => parseEthToWei("0.0000000000000000001")).toThrow(
      "Price cannot have more than 18 decimals."
    );
  });

  it.each(["1,5", "1e3", "-1", "+1", "abc", "1..2", ".", "1 000"])(
    "rejects invalid input %s",
    (value) => {
      expect(() => parseEthToWei(value)).toThrow(
        "Enter a price in ETH (up to 18 decimals)."
      );
    }
  );
});

describe("formatWeiToEth", () => {
  it("round-trips exact values without trailing zeros", () => {
    expect(formatWeiToEth(70_000_000_000_000_000n)).toBe("0.07");
    expect(formatWeiToEth(1_000_000_000_000_000_000n)).toBe("1");
    expect(formatWeiToEth(0n)).toBe("0");
    expect(formatWeiToEth(1n)).toBe("0.000000000000000001");
    expect(formatWeiToEth(1_000_000_000_000_000_001n)).toBe(
      "1.000000000000000001"
    );
    expect(formatWeiToEth(2_049_999_999_999_999_700n)).toBe(
      "2.0499999999999997"
    );
  });
});
