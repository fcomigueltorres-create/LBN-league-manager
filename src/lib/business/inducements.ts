export interface InducementCatalogEntry {
  id: string;
  name: string;
  costPerUnit: number;
  maxQty: number;
  teamRestriction: string;
}

export interface LeagueInducementLimit {
  inducementId: string;
  qtyLimit: number;
}

export interface InducementSelection {
  inducementId: string;
  qty: number;
}

export interface InducementValidationResult {
  valid: boolean;
  totalCost: number;
  errors: string[];
}

/** `teamTags` should describe the purchasing team (e.g. its race, and any
 * special rules) so restrictions like "Favoured of Nurgle" can be checked.
 * "Any" restriction always passes. */
export function isTeamEligibleForInducement(
  teamRestriction: string,
  teamTags: string[],
): boolean {
  const restriction = teamRestriction.trim().toLowerCase();
  if (restriction === "any" || restriction === "") return true;
  const normalizedTags = teamTags.map((t) => t.trim().toLowerCase());
  return normalizedTags.some(
    (tag) => restriction.includes(tag) || tag.includes(restriction),
  );
}

/** Validates a set of inducement selections against the league's catalog +
 * per-league quantity limits + team eligibility + treasury balance. Returns
 * the total cost and any validation errors (empty array if valid). */
export function validateInducementSelections(params: {
  selections: InducementSelection[];
  catalog: InducementCatalogEntry[];
  leagueLimits: LeagueInducementLimit[];
  teamTags: string[];
  treasuryBalance: number;
}): InducementValidationResult {
  const errors: string[] = [];
  let totalCost = 0;

  const catalogById = new Map(params.catalog.map((c) => [c.id, c]));
  const limitById = new Map(
    params.leagueLimits.map((l) => [l.inducementId, l.qtyLimit]),
  );

  for (const selection of params.selections) {
    if (selection.qty <= 0) continue;
    const entry = catalogById.get(selection.inducementId);
    if (!entry) {
      errors.push(`Unknown inducement: ${selection.inducementId}`);
      continue;
    }
    const leagueLimit = limitById.get(selection.inducementId) ?? entry.maxQty;
    const effectiveLimit = Math.min(entry.maxQty, leagueLimit);
    if (selection.qty > effectiveLimit) {
      errors.push(
        `${entry.name}: requested ${selection.qty} exceeds limit of ${effectiveLimit}`,
      );
    }
    if (!isTeamEligibleForInducement(entry.teamRestriction, params.teamTags)) {
      errors.push(`${entry.name}: team is not eligible (${entry.teamRestriction})`);
    }
    totalCost += entry.costPerUnit * selection.qty;
  }

  if (totalCost > params.treasuryBalance) {
    errors.push(
      `Total inducement cost ${totalCost} exceeds treasury balance ${params.treasuryBalance}`,
    );
  }

  return { valid: errors.length === 0, totalCost, errors };
}
