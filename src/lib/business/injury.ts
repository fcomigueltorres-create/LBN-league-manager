export type InjuryOutcome =
  | "BADLY_HURT"
  | "SERIOUSLY_HURT"
  | "SERIOUS_INJURY"
  | "LASTING_INJURY"
  | "DEAD";

export interface InjuryResolution {
  outcome: InjuryOutcome;
  name: string;
  missesNextGame: boolean;
  gainsNiggling: boolean;
  permanentlyRemoved: boolean;
  /** True if a secondary D6 roll is required to determine which stat is reduced. */
  requiresStatReductionRoll: boolean;
}

const INJURY_TABLE: { low: number; high: number; resolution: InjuryResolution }[] = [
  {
    low: 1,
    high: 8,
    resolution: {
      outcome: "BADLY_HURT",
      name: "Badly Hurt",
      missesNextGame: false,
      gainsNiggling: false,
      permanentlyRemoved: false,
      requiresStatReductionRoll: false,
    },
  },
  {
    low: 9,
    high: 10,
    resolution: {
      outcome: "SERIOUSLY_HURT",
      name: "Seriously Hurt",
      missesNextGame: true,
      gainsNiggling: false,
      permanentlyRemoved: false,
      requiresStatReductionRoll: false,
    },
  },
  {
    low: 11,
    high: 12,
    resolution: {
      outcome: "SERIOUS_INJURY",
      name: "Serious Injury",
      missesNextGame: true,
      gainsNiggling: true,
      permanentlyRemoved: false,
      requiresStatReductionRoll: false,
    },
  },
  {
    low: 13,
    high: 14,
    resolution: {
      outcome: "LASTING_INJURY",
      name: "Lasting Injury",
      missesNextGame: true,
      gainsNiggling: false,
      permanentlyRemoved: false,
      requiresStatReductionRoll: true,
    },
  },
  {
    low: 15,
    high: 16,
    resolution: {
      outcome: "DEAD",
      name: "Dead",
      missesNextGame: false,
      gainsNiggling: false,
      permanentlyRemoved: true,
      requiresStatReductionRoll: false,
    },
  },
];

/** Resolves a D16 casualty roll into its injury outcome. */
export function resolveInjuryRoll(d16Roll: number): InjuryResolution {
  if (!Number.isInteger(d16Roll) || d16Roll < 1 || d16Roll > 16) {
    throw new Error(`d16Roll must be an integer between 1 and 16, got ${d16Roll}`);
  }
  const entry = INJURY_TABLE.find((e) => d16Roll >= e.low && d16Roll <= e.high);
  if (!entry) {
    throw new Error(`No injury table entry covers roll ${d16Roll}`);
  }
  return entry.resolution;
}

export type ReducibleStat = "AV" | "MA" | "PA" | "AG" | "ST";

/** Resolves the secondary D6 roll used for Lasting Injury stat reduction. */
export function resolveLastingInjuryStat(d6Roll: number): ReducibleStat {
  if (!Number.isInteger(d6Roll) || d6Roll < 1 || d6Roll > 6) {
    throw new Error(`d6Roll must be an integer between 1 and 6, got ${d6Roll}`);
  }
  if (d6Roll <= 2) return "AV";
  if (d6Roll === 3) return "MA";
  if (d6Roll === 4) return "PA";
  if (d6Roll === 5) return "AG";
  return "ST";
}

/** Applies a permanent stat reduction from a Lasting Injury.
 * AV/MA/ST are "higher is better" so they decrease by 1;
 * AG/PA are target numbers so a worse stat increases by 1. */
export function applyStatReduction(
  stat: ReducibleStat,
  currentValue: number,
): number {
  if (stat === "AG" || stat === "PA") {
    return currentValue + 1;
  }
  return Math.max(0, currentValue - 1);
}

/** Niggling Injury persistence: a player carrying N niggling injuries applies
 * a +N modifier to future D16 injury rolls (capped at 15 to keep the roll in range). */
export function applyNigglingModifier(
  d16Roll: number,
  nigglingInjuries: number,
): number {
  return Math.min(15, d16Roll + nigglingInjuries);
}
