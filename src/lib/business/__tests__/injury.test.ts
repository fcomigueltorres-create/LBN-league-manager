import { describe, it, expect } from "vitest";
import {
  resolveInjuryRoll,
  resolveLastingInjuryStat,
  applyStatReduction,
  applyNigglingModifier,
} from "../injury";

describe("resolveInjuryRoll", () => {
  it.each([
    [1, "BADLY_HURT"],
    [8, "BADLY_HURT"],
    [9, "SERIOUSLY_HURT"],
    [10, "SERIOUSLY_HURT"],
    [11, "SERIOUS_INJURY"],
    [12, "SERIOUS_INJURY"],
    [13, "LASTING_INJURY"],
    [14, "LASTING_INJURY"],
    [15, "DEAD"],
    [16, "DEAD"],
  ])("resolves roll %i to %s", (roll, outcome) => {
    expect(resolveInjuryRoll(roll).outcome).toBe(outcome);
  });

  it("Badly Hurt has no long-term effects", () => {
    const r = resolveInjuryRoll(4);
    expect(r.missesNextGame).toBe(false);
    expect(r.gainsNiggling).toBe(false);
    expect(r.permanentlyRemoved).toBe(false);
  });

  it("Serious Injury grants niggling + misses next game", () => {
    const r = resolveInjuryRoll(11);
    expect(r.missesNextGame).toBe(true);
    expect(r.gainsNiggling).toBe(true);
  });

  it("Lasting Injury requires a secondary stat-reduction roll", () => {
    const r = resolveInjuryRoll(13);
    expect(r.missesNextGame).toBe(true);
    expect(r.requiresStatReductionRoll).toBe(true);
  });

  it("Dead permanently removes the player", () => {
    const r = resolveInjuryRoll(16);
    expect(r.permanentlyRemoved).toBe(true);
  });

  it("throws for out-of-range rolls", () => {
    expect(() => resolveInjuryRoll(0)).toThrow();
    expect(() => resolveInjuryRoll(17)).toThrow();
    expect(() => resolveInjuryRoll(1.5)).toThrow();
  });
});

describe("resolveLastingInjuryStat", () => {
  it.each([
    [1, "AV"],
    [2, "AV"],
    [3, "MA"],
    [4, "PA"],
    [5, "AG"],
    [6, "ST"],
  ])("maps d6 roll %i to %s", (roll, stat) => {
    expect(resolveLastingInjuryStat(roll)).toBe(stat);
  });

  it("throws for out-of-range rolls", () => {
    expect(() => resolveLastingInjuryStat(0)).toThrow();
    expect(() => resolveLastingInjuryStat(7)).toThrow();
  });
});

describe("applyStatReduction", () => {
  it("decreases AV/MA/ST by 1", () => {
    expect(applyStatReduction("AV", 9)).toBe(8);
    expect(applyStatReduction("MA", 6)).toBe(5);
    expect(applyStatReduction("ST", 3)).toBe(2);
  });
  it("does not go below zero", () => {
    expect(applyStatReduction("ST", 0)).toBe(0);
  });
  it("worsens AG/PA target number by +1", () => {
    expect(applyStatReduction("AG", 3)).toBe(4);
    expect(applyStatReduction("PA", 4)).toBe(5);
  });
});

describe("applyNigglingModifier", () => {
  it("adds the niggling count to the roll", () => {
    expect(applyNigglingModifier(10, 1)).toBe(11);
    expect(applyNigglingModifier(10, 2)).toBe(12);
  });
  it("caps the modified roll at 15 to stay resolvable", () => {
    expect(applyNigglingModifier(15, 3)).toBe(15);
  });
});
