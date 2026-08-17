import { describe, it, expect } from "vitest";
import { computeMatchReportEffects, type ComputeMatchReportInput } from "../matchReport";

const scoring = { win: 3, draw: 1, loss: 0 };

function baseInput(overrides: Partial<ComputeMatchReportInput> = {}): ComputeMatchReportInput {
  return {
    homeTeamId: "home",
    awayTeamId: "away",
    homeScore: 2,
    awayScore: 1,
    homeTeamSpecialRules: [],
    awayTeamSpecialRules: [],
    playerActions: [],
    scoring,
    ...overrides,
  };
}

describe("computeMatchReportEffects", () => {
  it("resolves a home win: results, W/D/L deltas, and points", () => {
    const result = computeMatchReportEffects(baseInput());
    expect(result.homeResult).toBe("WIN");
    expect(result.awayResult).toBe("LOSS");

    const home = result.teamUpdates.find((u) => u.teamId === "home")!;
    const away = result.teamUpdates.find((u) => u.teamId === "away")!;
    expect(home).toMatchObject({ winsDelta: 1, drawsDelta: 0, lossesDelta: 0, pointsDelta: 3 });
    expect(away).toMatchObject({ winsDelta: 0, drawsDelta: 0, lossesDelta: 1, pointsDelta: 0 });
  });

  it("resolves a draw for both teams", () => {
    const result = computeMatchReportEffects(baseInput({ homeScore: 1, awayScore: 1 }));
    expect(result.homeResult).toBe("DRAW");
    expect(result.awayResult).toBe("DRAW");
    expect(result.teamUpdates.every((u) => u.pointsDelta === 1)).toBe(true);
  });

  it("awards winnings for both teams based on outcome", () => {
    const result = computeMatchReportEffects(baseInput());
    const homeWinnings = result.treasuryChanges.find(
      (c) => c.teamId === "home" && c.type === "WINNINGS",
    );
    const awayWinnings = result.treasuryChanges.find(
      (c) => c.teamId === "away" && c.type === "WINNINGS",
    );
    expect(homeWinnings!.amount).toBeGreaterThan(awayWinnings!.amount);
  });

  it("computes SPP awards per team honoring special rules independently", () => {
    const result = computeMatchReportEffects(
      baseInput({
        homeTeamSpecialRules: ["Brutos brutales"],
        playerActions: [
          { playerId: "h1", teamId: "home", action: "TOUCHDOWN", count: 1 },
          { playerId: "h2", teamId: "home", action: "CASUALTY", count: 1 },
          { playerId: "a1", teamId: "away", action: "TOUCHDOWN", count: 1 },
        ],
      }),
    );
    expect(result.sppAwards.find((a) => a.playerId === "h1")?.amount).toBe(2); // Brutos: 2/TD
    expect(result.sppAwards.find((a) => a.playerId === "h2")?.amount).toBe(3); // Brutos: 3/cas
    expect(result.sppAwards.find((a) => a.playerId === "a1")?.amount).toBe(3); // standard 3/TD
  });

  it("includes extra treasury changes (inducements, staff) alongside winnings", () => {
    const result = computeMatchReportEffects(
      baseInput({
        extraTreasuryChanges: [
          { teamId: "home", type: "INDUCEMENT", amount: -100_000, description: "Bribes x1" },
        ],
      }),
    );
    expect(
      result.treasuryChanges.some(
        (c) => c.type === "INDUCEMENT" && c.amount === -100_000,
      ),
    ).toBe(true);
    // Winnings entries are still present alongside the extra change.
    expect(result.treasuryChanges.filter((c) => c.type === "WINNINGS")).toHaveLength(2);
  });

  it("rejects negative scores", () => {
    expect(() => computeMatchReportEffects(baseInput({ homeScore: -1 }))).toThrow();
  });

  it("handles a full multi-outcome scenario (win/loss on one match, mixed actions)", () => {
    const result = computeMatchReportEffects(
      baseInput({
        homeScore: 3,
        awayScore: 0,
        awayTeamSpecialRules: ["Brutos brutales"],
        playerActions: [
          { playerId: "h1", teamId: "home", action: "TOUCHDOWN", count: 2 },
          { playerId: "h1", teamId: "home", action: "INTERCEPTION", count: 1 },
          { playerId: "a1", teamId: "away", action: "CASUALTY", count: 1 },
        ],
      }),
    );
    expect(result.homeResult).toBe("WIN");
    expect(result.awayResult).toBe("LOSS");
    // h1: 2 TD * 3 + 1 INT * 2 = 8
    expect(result.sppAwards.find((a) => a.playerId === "h1" && a.action === "TOUCHDOWN")?.amount).toBe(6);
    expect(result.sppAwards.find((a) => a.playerId === "h1" && a.action === "INTERCEPTION")?.amount).toBe(2);
    // a1: Brutos Brutales -> 3 SPP/cas
    expect(result.sppAwards.find((a) => a.playerId === "a1")?.amount).toBe(3);
  });
});
