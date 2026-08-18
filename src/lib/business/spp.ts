import {
  STANDARD_SPP,
  SPP_TEAM_RULE_OVERRIDES,
  normalizeRuleName,
} from "./constants";

export type ActionKind = "TOUCHDOWN" | "INTERCEPTION" | "CASUALTY" | "BHE";

export interface PlayerActionInput {
  playerId: string;
  action: ActionKind;
  count: number;
}

export interface SppAwardResult {
  playerId: string;
  action: ActionKind;
  amount: number;
}

/** Resolves the effective SPP-per-action table for a team, applying any
 * special-rule overrides (e.g. Brutos Brutales: 3 SPP/cas, 2 SPP/TD). */
export function resolveSppTable(
  teamSpecialRules: string[],
): Record<ActionKind, number> {
  const table: Record<ActionKind, number> = {
    TOUCHDOWN: STANDARD_SPP.TOUCHDOWN!,
    INTERCEPTION: STANDARD_SPP.INTERCEPTION!,
    CASUALTY: STANDARD_SPP.CASUALTY!,
    BHE: STANDARD_SPP.BHE!,
  };

  for (const rule of teamSpecialRules) {
    const override = SPP_TEAM_RULE_OVERRIDES[normalizeRuleName(rule)];
    if (!override) continue;
    for (const [action, value] of Object.entries(override)) {
      if (value !== undefined) {
        table[action as ActionKind] = value;
      }
    }
  }

  return table;
}

/** Computes SPP awards for a list of per-player match actions, honoring
 * team special-rule overrides. Multiple entries for the same player/action
 * are aggregated into a single award. */
export function computeSppAwards(
  actions: PlayerActionInput[],
  teamSpecialRules: string[],
): SppAwardResult[] {
  const table = resolveSppTable(teamSpecialRules);
  const byPlayerAction = new Map<string, SppAwardResult>();

  for (const entry of actions) {
    if (entry.count <= 0) continue;
    const perAction = table[entry.action];
    const amount = perAction * entry.count;
    const key = `${entry.playerId}:${entry.action}`;
    const existing = byPlayerAction.get(key);
    if (existing) {
      existing.amount += amount;
    } else {
      byPlayerAction.set(key, {
        playerId: entry.playerId,
        action: entry.action,
        amount,
      });
    }
  }

  return [...byPlayerAction.values()];
}

export function sppBalance(earned: number, expended: number): number {
  return earned - expended;
}
