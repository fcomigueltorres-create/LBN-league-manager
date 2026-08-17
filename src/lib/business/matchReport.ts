import { computeSppAwards, type PlayerActionInput, type SppAwardResult } from "./spp";
import { computeMatchWinnings, type MatchOutcome } from "./treasury";
import { computePoints, type ScoringConfig } from "./standings";

export interface MatchPlayerAction extends PlayerActionInput {
  teamId: string;
}

export interface TeamTreasuryChange {
  teamId: string;
  type: "WINNINGS" | "INDUCEMENT" | "STAFF" | "PLAYER" | "OTHER";
  amount: number;
  description: string;
}

export interface TeamStatusUpdate {
  teamId: string;
  result: MatchOutcome;
  winsDelta: number;
  drawsDelta: number;
  lossesDelta: number;
  pointsDelta: number;
}

export interface MatchReportComputation {
  homeResult: MatchOutcome;
  awayResult: MatchOutcome;
  sppAwards: SppAwardResult[];
  treasuryChanges: TeamTreasuryChange[];
  teamUpdates: TeamStatusUpdate[];
}

export interface ComputeMatchReportInput {
  homeTeamId: string;
  awayTeamId: string;
  homeScore: number;
  awayScore: number;
  homeTeamSpecialRules: string[];
  awayTeamSpecialRules: string[];
  playerActions: MatchPlayerAction[];
  scoring: ScoringConfig;
  extraTreasuryChanges?: TeamTreasuryChange[];
}

function resultFor(score: number, opponentScore: number): MatchOutcome {
  if (score > opponentScore) return "WIN";
  if (score < opponentScore) return "LOSS";
  return "DRAW";
}

function teamUpdateFor(
  teamId: string,
  result: MatchOutcome,
  scoring: ScoringConfig,
): TeamStatusUpdate {
  return {
    teamId,
    result,
    winsDelta: result === "WIN" ? 1 : 0,
    drawsDelta: result === "DRAW" ? 1 : 0,
    lossesDelta: result === "LOSS" ? 1 : 0,
    pointsDelta: computePoints(
      result === "WIN" ? 1 : 0,
      result === "DRAW" ? 1 : 0,
      result === "LOSS" ? 1 : 0,
      scoring,
    ),
  };
}

/** Pure orchestration of a match report's downstream effects: SPP awards
 * (respecting per-team special rules), treasury winnings, and W/D/L + points
 * updates for both teams. The API layer is responsible for persisting the
 * result inside a transaction alongside injuries and audit log entries. */
export function computeMatchReportEffects(
  input: ComputeMatchReportInput,
): MatchReportComputation {
  if (input.homeScore < 0 || input.awayScore < 0) {
    throw new Error("Scores must be non-negative");
  }

  const homeResult = resultFor(input.homeScore, input.awayScore);
  const awayResult = resultFor(input.awayScore, input.homeScore);

  const homePlayerActions = input.playerActions.filter(
    (a) => a.teamId === input.homeTeamId,
  );
  const awayPlayerActions = input.playerActions.filter(
    (a) => a.teamId === input.awayTeamId,
  );

  const sppAwards = [
    ...computeSppAwards(homePlayerActions, input.homeTeamSpecialRules),
    ...computeSppAwards(awayPlayerActions, input.awayTeamSpecialRules),
  ];

  const treasuryChanges: TeamTreasuryChange[] = [
    {
      teamId: input.homeTeamId,
      type: "WINNINGS",
      amount: computeMatchWinnings(homeResult),
      description: `Match winnings (${homeResult})`,
    },
    {
      teamId: input.awayTeamId,
      type: "WINNINGS",
      amount: computeMatchWinnings(awayResult),
      description: `Match winnings (${awayResult})`,
    },
    ...(input.extraTreasuryChanges ?? []),
  ];

  const teamUpdates = [
    teamUpdateFor(input.homeTeamId, homeResult, input.scoring),
    teamUpdateFor(input.awayTeamId, awayResult, input.scoring),
  ];

  return { homeResult, awayResult, sppAwards, treasuryChanges, teamUpdates };
}
