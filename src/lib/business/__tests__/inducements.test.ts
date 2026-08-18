import { describe, it, expect } from "vitest";
import {
  validateInducementSelections,
  isTeamEligibleForInducement,
  type InducementCatalogEntry,
} from "../inducements";

const catalog: InducementCatalogEntry[] = [
  { id: "bribes", name: "Bribes", costPerUnit: 100_000, maxQty: 3, teamRestriction: "Any" },
  {
    id: "plague-doctor",
    name: "Plague Doctor",
    costPerUnit: 100_000,
    maxQty: 1,
    teamRestriction: "Favoured of Nurgle",
  },
  { id: "wizard", name: "Sports-Wizard", costPerUnit: 150_000, maxQty: 1, teamRestriction: "Any" },
];

describe("isTeamEligibleForInducement", () => {
  it("Any restriction always passes", () => {
    expect(isTeamEligibleForInducement("Any", [])).toBe(true);
  });
  it("matches a team tag against the restriction text", () => {
    expect(
      isTeamEligibleForInducement("Favoured of Nurgle", ["Favoured of Nurgle"]),
    ).toBe(true);
  });
  it("rejects a team without the matching tag", () => {
    expect(isTeamEligibleForInducement("Favoured of Nurgle", ["Human"])).toBe(false);
  });
});

describe("validateInducementSelections", () => {
  it("accepts a valid combination within budget and limits", () => {
    const result = validateInducementSelections({
      selections: [{ inducementId: "bribes", qty: 2 }],
      catalog,
      leagueLimits: [{ inducementId: "bribes", qtyLimit: 3 }],
      teamTags: ["Human"],
      treasuryBalance: 300_000,
    });
    expect(result.valid).toBe(true);
    expect(result.totalCost).toBe(200_000);
    expect(result.errors).toEqual([]);
  });

  it("rejects exceeding the league-configured quantity limit", () => {
    const result = validateInducementSelections({
      selections: [{ inducementId: "bribes", qty: 3 }],
      catalog,
      leagueLimits: [{ inducementId: "bribes", qtyLimit: 1 }],
      teamTags: ["Human"],
      treasuryBalance: 1_000_000,
    });
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toMatch(/exceeds limit/);
  });

  it("rejects a team-restricted inducement for an ineligible team", () => {
    const result = validateInducementSelections({
      selections: [{ inducementId: "plague-doctor", qty: 1 }],
      catalog,
      leagueLimits: [],
      teamTags: ["Human"],
      treasuryBalance: 1_000_000,
    });
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toMatch(/not eligible/);
  });

  it("rejects a combination that exceeds the treasury balance", () => {
    const result = validateInducementSelections({
      selections: [{ inducementId: "wizard", qty: 1 }],
      catalog,
      leagueLimits: [],
      teamTags: ["Human"],
      treasuryBalance: 100_000,
    });
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => /exceeds treasury balance/.test(e))).toBe(true);
  });

  it("validates multiple inducements together and sums their cost", () => {
    const result = validateInducementSelections({
      selections: [
        { inducementId: "bribes", qty: 1 },
        { inducementId: "wizard", qty: 1 },
      ],
      catalog,
      leagueLimits: [{ inducementId: "bribes", qtyLimit: 3 }],
      teamTags: ["Human"],
      treasuryBalance: 300_000,
    });
    expect(result.valid).toBe(true);
    expect(result.totalCost).toBe(250_000);
  });

  it("flags unknown inducement ids", () => {
    const result = validateInducementSelections({
      selections: [{ inducementId: "nonexistent", qty: 1 }],
      catalog,
      leagueLimits: [],
      teamTags: [],
      treasuryBalance: 1_000_000,
    });
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toMatch(/Unknown inducement/);
  });
});
