import { describe, it, expect } from "vitest";
import {
  applyTreasuryTransaction,
  canAfford,
  computeMatchWinnings,
  applyTransactionSequence,
} from "../treasury";

describe("applyTreasuryTransaction", () => {
  it("applies income", () => {
    const result = applyTreasuryTransaction(100_000, 20_000);
    expect(result).toEqual({ valid: true, newBalance: 120_000, errors: [] });
  });

  it("applies a valid expense", () => {
    const result = applyTreasuryTransaction(100_000, -40_000);
    expect(result).toEqual({ valid: true, newBalance: 60_000, errors: [] });
  });

  it("allows spending the exact balance (edge case)", () => {
    const result = applyTreasuryTransaction(50_000, -50_000);
    expect(result.valid).toBe(true);
    expect(result.newBalance).toBe(0);
  });

  it("rejects overspending", () => {
    const result = applyTreasuryTransaction(10_000, -20_000);
    expect(result.valid).toBe(false);
    expect(result.newBalance).toBe(10_000);
    expect(result.errors[0]).toMatch(/Insufficient funds/);
  });
});

describe("canAfford", () => {
  it("true when cost <= balance", () => {
    expect(canAfford(100, 100)).toBe(true);
    expect(canAfford(100, 50)).toBe(true);
  });
  it("false when cost > balance", () => {
    expect(canAfford(100, 101)).toBe(false);
  });
});

describe("computeMatchWinnings", () => {
  it("pays winnings per W/D/L", () => {
    expect(computeMatchWinnings("WIN")).toBeGreaterThan(computeMatchWinnings("DRAW"));
    expect(computeMatchWinnings("DRAW")).toBeGreaterThan(computeMatchWinnings("LOSS"));
    expect(computeMatchWinnings("LOSS")).toBe(0);
  });
});

describe("applyTransactionSequence", () => {
  it("applies several transactions in order", () => {
    const result = applyTransactionSequence(100_000, [20_000, -30_000, -10_000]);
    expect(result.valid).toBe(true);
    expect(result.newBalance).toBe(80_000);
  });

  it("stops at the first overdraw and reports the balance at that point", () => {
    const result = applyTransactionSequence(50_000, [10_000, -100_000, 5_000]);
    expect(result.valid).toBe(false);
    expect(result.newBalance).toBe(60_000);
  });
});
