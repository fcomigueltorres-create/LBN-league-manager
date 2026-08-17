import { describe, it, expect } from "vitest";
import { computePoints, sortStandings, type TeamRecord } from "../standings";

describe("computePoints", () => {
  it("computes points from W/D/L using the league scoring config", () => {
    expect(computePoints(2, 1, 1, { win: 3, draw: 1, loss: 0 })).toBe(7);
  });
});

describe("sortStandings", () => {
  const base: TeamRecord = {
    teamId: "",
    teamName: "",
    played: 1,
    wins: 0,
    draws: 0,
    losses: 0,
    points: 0,
    goalsFor: 0,
    goalsAgainst: 0,
  };

  it("sorts by points descending", () => {
    const teams: TeamRecord[] = [
      { ...base, teamId: "a", teamName: "A", points: 3 },
      { ...base, teamId: "b", teamName: "B", points: 9 },
      { ...base, teamId: "c", teamName: "C", points: 6 },
    ];
    const rows = sortStandings(teams, []);
    expect(rows.map((r) => r.teamId)).toEqual(["b", "c", "a"]);
    expect(rows.map((r) => r.position)).toEqual([1, 2, 3]);
  });

  it("breaks ties with most_wins", () => {
    const teams: TeamRecord[] = [
      { ...base, teamId: "a", teamName: "A", points: 6, wins: 1, draws: 3 },
      { ...base, teamId: "b", teamName: "B", points: 6, wins: 2, draws: 0 },
    ];
    const rows = sortStandings(teams, ["most_wins"]);
    expect(rows[0]?.teamId).toBe("b");
  });

  it("breaks ties with td_diff", () => {
    const teams: TeamRecord[] = [
      { ...base, teamId: "a", teamName: "A", points: 6, goalsFor: 5, goalsAgainst: 4 },
      { ...base, teamId: "b", teamName: "B", points: 6, goalsFor: 8, goalsAgainst: 2 },
    ];
    const rows = sortStandings(teams, ["td_diff"]);
    expect(rows[0]?.teamId).toBe("b");
    expect(rows[0]?.goalDifference).toBe(6);
  });

  it("breaks ties with head_to_head using the provided lookup", () => {
    const teams: TeamRecord[] = [
      { ...base, teamId: "a", teamName: "A", points: 6 },
      { ...base, teamId: "b", teamName: "B", points: 6 },
    ];
    const h2h = (teamA: string, teamB: string) => {
      if (teamA === "b" && teamB === "a") return 3; // b beat a head-to-head
      return 0;
    };
    const rows = sortStandings(teams, ["head_to_head"], h2h);
    expect(rows[0]?.teamId).toBe("b");
  });

  it("applies tiebreakers in configured order", () => {
    const teams: TeamRecord[] = [
      { ...base, teamId: "a", teamName: "A", points: 6, wins: 2, goalsFor: 1, goalsAgainst: 1 },
      { ...base, teamId: "b", teamName: "B", points: 6, wins: 2, goalsFor: 9, goalsAgainst: 0 },
    ];
    // Same points and wins -> td_diff decides
    const rows = sortStandings(teams, ["most_wins", "td_diff"]);
    expect(rows[0]?.teamId).toBe("b");
  });

  it("falls back to alphabetical order when fully tied", () => {
    const teams: TeamRecord[] = [
      { ...base, teamId: "z", teamName: "Zebras", points: 3 },
      { ...base, teamId: "a", teamName: "Aardvarks", points: 3 },
    ];
    const rows = sortStandings(teams, []);
    expect(rows[0]?.teamName).toBe("Aardvarks");
  });
});
