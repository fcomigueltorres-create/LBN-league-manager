import { describe, it, expect } from "vitest";
import {
  canAccessSkillCategory,
  validateSkillPurchase,
  canIncreaseStat,
  applyStatIncrease,
  validateStatIncrease,
} from "../progression";

describe("canAccessSkillCategory", () => {
  it("allows Primary and Secondary", () => {
    expect(canAccessSkillCategory("PRIMARY")).toBe(true);
    expect(canAccessSkillCategory("SECONDARY")).toBe(true);
  });
  it("rejects None", () => {
    expect(canAccessSkillCategory("NONE")).toBe(false);
  });
});

describe("validateSkillPurchase", () => {
  it("succeeds with primary access and enough SPP", () => {
    const result = validateSkillPurchase({
      categoryAccess: "PRIMARY",
      sppBalance: 6,
      alreadyKnownSkillIds: [],
      skillId: "dodge",
    });
    expect(result).toEqual({ valid: true, errors: [] });
  });

  it("fails when category access is None", () => {
    const result = validateSkillPurchase({
      categoryAccess: "NONE",
      sppBalance: 10,
      alreadyKnownSkillIds: [],
      skillId: "dodge",
    });
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toMatch(/access/i);
  });

  it("fails when SPP balance is insufficient", () => {
    const result = validateSkillPurchase({
      categoryAccess: "SECONDARY",
      sppBalance: 5,
      alreadyKnownSkillIds: [],
      skillId: "dodge",
    });
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toMatch(/Insufficient SPP/);
  });

  it("fails when the skill is already known", () => {
    const result = validateSkillPurchase({
      categoryAccess: "PRIMARY",
      sppBalance: 20,
      alreadyKnownSkillIds: ["dodge"],
      skillId: "dodge",
    });
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toMatch(/already knows/);
  });

  it("reports every failing reason at once", () => {
    const result = validateSkillPurchase({
      categoryAccess: "NONE",
      sppBalance: 0,
      alreadyKnownSkillIds: ["dodge"],
      skillId: "dodge",
    });
    expect(result.errors).toHaveLength(3);
  });
});

describe("canIncreaseStat", () => {
  it("allows MA/ST/AV below their natural maximum", () => {
    expect(canIncreaseStat("MA", 8)).toBe(true);
    expect(canIncreaseStat("ST", 7)).toBe(true);
    expect(canIncreaseStat("AV", 10)).toBe(true);
  });
  it("blocks MA/ST/AV at their natural maximum", () => {
    expect(canIncreaseStat("MA", 9)).toBe(false);
    expect(canIncreaseStat("ST", 8)).toBe(false);
    expect(canIncreaseStat("AV", 11)).toBe(false);
  });
  it("allows AG/PA above their natural minimum (target number)", () => {
    expect(canIncreaseStat("AG", 3)).toBe(true);
    expect(canIncreaseStat("PA", 4)).toBe(true);
  });
  it("blocks AG/PA at their natural minimum", () => {
    expect(canIncreaseStat("AG", 2)).toBe(false);
    expect(canIncreaseStat("PA", 2)).toBe(false);
  });
  it("blocks stats a position doesn't have (null)", () => {
    expect(canIncreaseStat("PA", null)).toBe(false);
  });
});

describe("applyStatIncrease", () => {
  it("increments MA/ST/AV", () => {
    expect(applyStatIncrease("MA", 6)).toBe(7);
    expect(applyStatIncrease("ST", 3)).toBe(4);
    expect(applyStatIncrease("AV", 8)).toBe(9);
  });
  it("decrements the AG/PA target number (improvement)", () => {
    expect(applyStatIncrease("AG", 4)).toBe(3);
    expect(applyStatIncrease("PA", 5)).toBe(4);
  });
});

describe("validateStatIncrease", () => {
  it("succeeds when under natural max and enough SPP", () => {
    const result = validateStatIncrease({
      stat: "ST",
      currentValue: 3,
      sppBalance: 8,
    });
    expect(result).toEqual({ valid: true, errors: [] });
  });

  it("fails at natural maximum even with enough SPP", () => {
    const result = validateStatIncrease({
      stat: "AV",
      currentValue: 11,
      sppBalance: 100,
    });
    expect(result.valid).toBe(false);
  });

  it("fails with insufficient SPP even under the max", () => {
    const result = validateStatIncrease({
      stat: "MA",
      currentValue: 6,
      sppBalance: 7,
    });
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toMatch(/Insufficient SPP/);
  });

  it("validates several positions/stats independently", () => {
    expect(
      validateStatIncrease({ stat: "AG", currentValue: 3, sppBalance: 8 })
        .valid,
    ).toBe(true);
    expect(
      validateStatIncrease({ stat: "AG", currentValue: 2, sppBalance: 8 })
        .valid,
    ).toBe(false);
    expect(
      validateStatIncrease({ stat: "PA", currentValue: null, sppBalance: 8 })
        .valid,
    ).toBe(false);
  });
});
