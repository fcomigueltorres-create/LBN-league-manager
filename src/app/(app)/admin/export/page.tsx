import { prisma } from "@/lib/prisma";
import { Card, LinkButton, EmptyState } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function AdminExportPage() {
  const leagues = await prisma.league.findMany({ orderBy: { name: "asc" } });
  const teams = await prisma.team.findMany({ orderBy: { name: "asc" }, include: { league: true } });

  return (
    <div className="grid gap-6 md:grid-cols-3">
      <Card>
        <h2 className="mb-3 text-sm font-semibold uppercase text-zinc-500">League Standings (PDF)</h2>
        {leagues.length === 0 ? (
          <EmptyState message="No leagues yet." />
        ) : (
          <ul className="flex flex-col gap-2">
            {leagues.map((l) => (
              <li key={l.id}>
                <LinkButton href={`/api/admin/export/standings/${l.id}`} variant="secondary">
                  {l.name}
                </LinkButton>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <h2 className="mb-3 text-sm font-semibold uppercase text-zinc-500">Team Rosters (PDF)</h2>
        {teams.length === 0 ? (
          <EmptyState message="No teams yet." />
        ) : (
          <ul className="flex max-h-96 flex-col gap-2 overflow-y-auto">
            {teams.map((t) => (
              <li key={t.id}>
                <LinkButton href={`/api/admin/export/roster/${t.id}`} variant="secondary">
                  {t.name} ({t.league.name})
                </LinkButton>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <h2 className="mb-3 text-sm font-semibold uppercase text-zinc-500">Audit Log (CSV)</h2>
        <LinkButton href="/api/admin/export/audit" variant="secondary">
          Download audit-log.csv
        </LinkButton>
      </Card>
    </div>
  );
}
