import { describe, expect, it } from "vitest";
import {
  chainNow,
  formatRemaining,
  isEmptyCheckpoint,
  isExpired,
  remainingSeconds,
} from "./time";

// S-08 (spec 013): 5-day custody period and inclusive frontier (P1/P1b,
// P11); empty custody is an explicit state (A-16).

const PERIOD = 432_000n;

describe("timing primitives", () => {
  it("empty checkpoint is detected (checkpoint 0)", () => {
    expect(isEmptyCheckpoint(0)).toBe(true);
    expect(isEmptyCheckpoint(0n)).toBe(true);
    expect(isEmptyCheckpoint(1n)).toBe(false);
  });

  it("remaining seconds at the inclusive frontier is zero (expired)", () => {
    const checkpoint = 1_000n;
    expect(isExpired(checkpoint, checkpoint + PERIOD, PERIOD)).toBe(true);
    expect(remainingSeconds(checkpoint, checkpoint + PERIOD, PERIOD)).toBe(0);
  });

  it("one second before the frontier still has one second left", () => {
    const checkpoint = 1_000n;
    const now = checkpoint + PERIOD - 1n;
    expect(isExpired(checkpoint, now, PERIOD)).toBe(false);
    expect(remainingSeconds(checkpoint, now, PERIOD)).toBe(1);
  });

  it("missing custody is never expired", () => {
    expect(isExpired(0n, 10_000n, PERIOD)).toBe(false);
  });

  it("formats days/hours/minutes/seconds", () => {
    expect(formatRemaining(432_000)).toBe("5d 0h 0m 0s");
    expect(formatRemaining(431_999)).toBe("4d 23h 59m 59s");
    expect(formatRemaining(61)).toBe("0d 0h 1m 1s");
    expect(formatRemaining(0)).toBe("0d 0h 0m 0s");
  });

  it("advances the chain clock from the anchored block time", () => {
    expect(chainNow(1_000n, 10_000, 10_000)).toBe(1_000n);
    expect(chainNow(1_000n, 10_000, 15_000)).toBe(1_005n);
  });
});
