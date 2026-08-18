export interface TeamRecord {
  teamId: string;
  teamName: string;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  points: number;
  goalsFor: number;
  goalsAgainst: number;
}

export interface ScoringConfig {
  win: number;
  draw: number;
  loss: number;
}

export type Tiebreaker = "most_wins" | "head_to_head" | "td_diff";

export interface StandingsRow extends TeamRecord {
  position: number;
  goalDifference: number;
}

/** Computes each team's league points from W/D/L using the league's scoring
 * config (points are not necessarily re-derived elsewhere; this is the
 * single source of truth). */
export function computePoints(
  wins: number,
  draws: number,
  losses: number,
  scoring: ScoringConfig,
): number {
  return wins * scoring.win + draws * scoring.draw + losses * scoring.loss;
}

/** head-to-head lookup: given two team ids, returns the points the first
 * team earned against the second (used only as a tiebreaker). */
export type HeadToHeadLookup = (teamA: string, teamB: string) => number;

export function sortStandings(
  teams: TeamRecord[],
  tiebreakers: Tiebreaker[],
  headToHead?: HeadToHeadLookup,
): StandingsRow[] {
  const sorted = [...teams].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    for (const tb of tiebreakers) {
      if (tb === "most_wins" && b.wins !== a.wins) return b.wins - a.wins;
      if (tb === "td_diff") {
        const diffA = a.goalsFor - a.goalsAgainst;
        const diffB = b.goalsFor - b.goalsAgainst;
        if (diffB !== diffA) return diffB - diffA;
      }
      if (tb === "head_to_head" && headToHead) {
        const h2h = headToHead(b.teamId, a.teamId) - headToHead(a.teamId, b.teamId);
        if (h2h !== 0) return h2h;
      }
    }
    return a.teamName.localeCompare(b.teamName);
  });

  return sorted.map((row, index) => ({
    ...row,
    position: index + 1,
    goalDifference: row.goalsFor - row.goalsAgainst,
  }));
}

export interface PlayerTdEntry {
  playerId: string;
  playerName: string;
  teamId: string;
  teamName: string;
  touchdowns: number;
}

export interface PlayerCasualtyEntry {
  playerId: string;
  playerName: string;
  teamId: string;
  teamName: string;
  casualtiesCaused: number;
}

export function topPlayersByTouchdowns(
  players: PlayerTdEntry[],
  limit = 10,
): PlayerTdEntry[] {
  return [...players]
    .sort((a, b) => b.touchdowns - a.touchdowns)
    .slice(0, limit);
}

export function topPlayersByCasualties(
  players: PlayerCasualtyEntry[],
  limit = 10,
): PlayerCasualtyEntry[] {
  return [...players]
    .sort((a, b) => b.casualtiesCaused - a.casualtiesCaused)
    .slice(0, limit);
}

export interface TeamTotalEntry {
  teamId: string;
  teamName: string;
  total: number;
}

export function topTeamsByTotal(
  teams: TeamTotalEntry[],
  limit = 10,
): TeamTotalEntry[] {
  return [...teams].sort((a, b) => b.total - a.total).slice(0, limit);
}
