export const SKILL_PURCHASE_COST_SPP = 6;
export const STAT_INCREASE_COST_SPP = 8;

export type CoreStat = "MA" | "ST" | "AG" | "PA" | "AV";

/** Natural characteristic limits (Blood Bowl 2020 core rules).
 * MA/ST/AV are "higher is better" and capped at a maximum value.
 * AG/PA are "target number" stats where lower is better, floored at a minimum. */
export const NATURAL_STAT_LIMIT: Record<CoreStat, number> = {
  MA: 9,
  ST: 8,
  AG: 2,
  PA: 2,
  AV: 11,
};

export const STANDARD_SPP: Record<string, number> = {
  TOUCHDOWN: 3,
  CASUALTY: 2,
  BHE: 1,
  INTERCEPTION: 2,
};

/** Per-special-rule overrides of the standard SPP table.
 * Keys are normalized (uppercase, trimmed) special rule names. */
export const SPP_TEAM_RULE_OVERRIDES: Record<string, Partial<Record<string, number>>> = {
  "BRUTOS BRUTALES": { TOUCHDOWN: 2, CASUALTY: 3 },
};

export function normalizeRuleName(name: string): string {
  return name.trim().toUpperCase();
}

export const MAX_ROSTER_SIZE = 16;
export const MAX_REROLLS = 8;
export const APOTHECARY_COST = 50_000;
export const ASSISTANT_COACH_COST = 10_000;
export const DEFAULT_REROLL_COST = 60_000;

