import "server-only";
import type { Prisma } from "@/generated/prisma/client";

function normalize(name: string): string {
  return name.trim().toLowerCase().replace(/s$/, "");
}

/** Team.race and Race.name come from different sheets of the source
 * spreadsheet and don't always agree on pluralization (e.g. team roster
 * "Dwarfs" vs. race catalog "Dwarf"). This does an exact match first,
 * falling back to a normalized (lowercase, singularized) comparison. */
export async function getRaceSpecialRules(
  db: Prisma.TransactionClient,
  teamRace: string,
): Promise<string[]> {
  const exact = await db.race.findUnique({ where: { name: teamRace } });
  if (exact) return exact.specialRules;

  const normalized = normalize(teamRace);
  const all = await db.race.findMany();
  const match = all.find((r) => normalize(r.name) === normalized);
  return match?.specialRules ?? [];
}
