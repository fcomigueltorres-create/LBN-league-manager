import {
  SKILL_PURCHASE_COST_SPP,
  STAT_INCREASE_COST_SPP,
  NATURAL_STAT_LIMIT,
  type CoreStat,
} from "./constants";

export type SkillCategoryCode = "G" | "A" | "S" | "P" | "D" | "M";
export type PositionAccessCode = "PRIMARY" | "SECONDARY" | "NONE";

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

function ok(): ValidationResult {
  return { valid: true, errors: [] };
}
function fail(...errors: string[]): ValidationResult {
  return { valid: false, errors };
}

/** Whether a position can purchase a skill from the given category
 * (must have Primary or Secondary access, not None). */
export function canAccessSkillCategory(access: PositionAccessCode): boolean {
  return access === "PRIMARY" || access === "SECONDARY";
}

/** Validates a skill purchase: category access + SPP balance + not already known. */
export function validateSkillPurchase(params: {
  categoryAccess: PositionAccessCode;
  sppBalance: number;
  alreadyKnownSkillIds: string[];
  skillId: string;
}): ValidationResult {
  const errors: string[] = [];
  if (!canAccessSkillCategory(params.categoryAccess)) {
    errors.push("Position does not have access to this skill category");
  }
  if (params.sppBalance < SKILL_PURCHASE_COST_SPP) {
    errors.push(
      `Insufficient SPP: needs ${SKILL_PURCHASE_COST_SPP}, has ${params.sppBalance}`,
    );
  }
  if (params.alreadyKnownSkillIds.includes(params.skillId)) {
    errors.push("Player already knows this skill");
  }
  return errors.length ? fail(...errors) : ok();
}

/** Whether a stat can still be increased without breaching its natural limit. */
export function canIncreaseStat(stat: CoreStat, currentValue: number | null): boolean {
  if (currentValue === null) return false;
  const limit = NATURAL_STAT_LIMIT[stat];
  if (stat === "AG" || stat === "PA") {
    return currentValue > limit;
  }
  return currentValue < limit;
}

/** Applies a characteristic increase. AG/PA improve by decreasing the target
 * number by 1; MA/ST/AV improve by increasing the value by 1. */
export function applyStatIncrease(stat: CoreStat, currentValue: number): number {
  if (stat === "AG" || stat === "PA") {
    return currentValue - 1;
  }
  return currentValue + 1;
}

export function validateStatIncrease(params: {
  stat: CoreStat;
  currentValue: number | null;
  sppBalance: number;
}): ValidationResult {
  const errors: string[] = [];
  if (!canIncreaseStat(params.stat, params.currentValue)) {
    errors.push(`${params.stat} is already at its natural maximum`);
  }
  if (params.sppBalance < STAT_INCREASE_COST_SPP) {
    errors.push(
      `Insufficient SPP: needs ${STAT_INCREASE_COST_SPP}, has ${params.sppBalance}`,
    );
  }
  return errors.length ? fail(...errors) : ok();
}
