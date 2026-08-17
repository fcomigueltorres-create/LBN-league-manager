import { describe, it, expect } from "vitest";
import { computeSppAwards, resolveSppTable } from "../spp";

describe("resolveSppTable", () => {
  it("returns the standard table with no special rules", () => {
    const table = resolveSppTable([]);
    expect(table).toEqual({
      TOUCHDOWN: 3,
      INTERCEPTION: 2,
      CASUALTY: 2,
      BHE: 1,
    });
  });

  it("applies Brutos Brutales overrides (case-insensitive)", () => {
    const table = resolveSppTable(["Brutos brutales"]);
    expect(table.TOUCHDOWN).toBe(2);
    expect(table.CASUALTY).toBe(3);
    expect(table.BHE).toBe(1);
    expect(table.INTERCEPTION).toBe(2);
  });

  it("ignores unrelated special rules", () => {
    const table = resolveSppTable(["Capitán del equipo", "Sobornos y corrupción"]);
    expect(table.TOUCHDOWN).toBe(3);
    expect(table.CASUALTY).toBe(2);
  });
});

describe("computeSppAwards", () => {
  it("computes standard SPP for a single TD", () => {
    const result = computeSppAwards(
      [{ playerId: "p1", action: "TOUCHDOWN", count: 1 }],
      [],
    );
    expect(result).toEqual([{ playerId: "p1", action: "TOUCHDOWN", amount: 3 }]);
  });

  it("aggregates multiple actions of the same type for a player", () => {
    const result = computeSppAwards(
      [
        { playerId: "p1", action: "CASUALTY", count: 1 },
        { playerId: "p1", action: "CASUALTY", count: 2 },
      ],
      [],
    );
    expect(result).toEqual([{ playerId: "p1", action: "CASUALTY", amount: 6 }]);
  });

  it("keeps separate awards per action type for the same player", () => {
    const result = computeSppAwards(
      [
        { playerId: "p1", action: "TOUCHDOWN", count: 1 },
        { playerId: "p1", action: "CASUALTY", count: 1 },
      ],
      [],
    );
    expect(result).toHaveLength(2);
    expect(result.find((r) => r.action === "TOUCHDOWN")?.amount).toBe(3);
    expect(result.find((r) => r.action === "CASUALTY")?.amount).toBe(2);
  });

  it("applies Brutos Brutales SPP overrides for multiple players", () => {
    const result = computeSppAwards(
      [
        { playerId: "p1", action: "TOUCHDOWN", count: 1 },
        { playerId: "p2", action: "CASUALTY", count: 2 },
        { playerId: "p3", action: "BHE", count: 1 },
      ],
      ["Brutos brutales"],
    );
    expect(result.find((r) => r.playerId === "p1")?.amount).toBe(2); // 2 SPP/TD
    expect(result.find((r) => r.playerId === "p2")?.amount).toBe(6); // 3 SPP/cas * 2
    expect(result.find((r) => r.playerId === "p3")?.amount).toBe(1); // BHE unaffected
  });

  it("ignores zero-count entries", () => {
    const result = computeSppAwards(
      [{ playerId: "p1", action: "TOUCHDOWN", count: 0 }],
      [],
    );
    expect(result).toEqual([]);
  });
});
