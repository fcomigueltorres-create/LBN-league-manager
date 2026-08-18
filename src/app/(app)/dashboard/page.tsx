import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { Card, PageHeader, Badge, EmptyState } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) return null;

  const leagues = await prisma.league.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      teams: { orderBy: { points: "desc" }, take: 3 },
      matches: {
        where: { status: "SCHEDULED" },
        orderBy: { scheduledDate: "asc" },
        take: 1,
        include: { homeTeam: true, awayTeam: true },
      },
    },
  });

  const recentMatches = await prisma.match.findMany({
    where: { status: "COMPLETED" },
    orderBy: { updatedAt: "desc" },
    take: 5,
    include: { homeTeam: true, awayTeam: true, league: true },
  });

  const myTeams =
    session.role === "MANAGER"
      ? await prisma.team.findMany({ where: { managerId: session.sub }, include: { league: true } })
      : [];

  return (
    <div>
      <PageHeader
        title={`Welcome, ${session.name}`}
        subtitle="Your leagues at a glance"
        actions={
          session.role === "ADMIN" ? (
            <Link
              href="/leagues/new"
              className="rounded-md bg-amber-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-amber-500"
            >
              + New League
            </Link>
          ) : undefined
        }
      />

      {myTeams.length > 0 && (
        <Card className="mb-6">
          <h2 className="mb-3 text-sm font-semibold uppercase text-zinc-500">My Teams</h2>
          <ul className="flex flex-wrap gap-3">
            {myTeams.map((t) => (
              <li key={t.id}>
                <Link
                  href={`/teams/${t.id}`}
                  className="block rounded-md border border-zinc-200 px-3 py-2 hover:border-amber-400"
                >
                  <div className="font-medium text-zinc-900">{t.name}</div>
                  <div className="text-xs text-zinc-500">
                    {t.league.name} · {t.race}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {leagues.map((league) => (
          <Card key={league.id}>
            <div className="mb-3 flex items-start justify-between">
              <div>
                <Link href={`/leagues/${league.id}`} className="font-semibold text-zinc-900 hover:text-amber-600">
                  {league.name}
                </Link>
                <div className="text-xs text-zinc-500">{league.season}</div>
              </div>
              <Badge tone={league.status === "ACTIVE" ? "green" : league.status === "SETUP" ? "amber" : "zinc"}>
                {league.status}
              </Badge>
            </div>

            {league.teams.length > 0 ? (
              <ol className="mb-3 space-y-1 text-sm">
                {league.teams.map((t, i) => (
                  <li key={t.id} className="flex justify-between text-zinc-700">
                    <span>
                      {i + 1}. {t.name}
                    </span>
                    <span className="text-zinc-500">{t.points} pts</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mb-3 text-sm text-zinc-400">No teams yet</p>
            )}

            {league.matches[0] && (
              <p className="text-xs text-zinc-500">
                Next: {league.matches[0].homeTeam.name} vs {league.matches[0].awayTeam.name}
              </p>
            )}
          </Card>
        ))}
        {leagues.length === 0 && <EmptyState message="No leagues yet. Create one to get started." />}
      </div>

      <Card className="mt-6">
        <h2 className="mb-3 text-sm font-semibold uppercase text-zinc-500">Recent Results</h2>
        {recentMatches.length === 0 ? (
          <EmptyState message="No completed matches yet." />
        ) : (
          <ul className="divide-y divide-zinc-100 text-sm">
            {recentMatches.map((m) => (
              <li key={m.id} className="flex items-center justify-between py-2">
                <Link href={`/matches/${m.id}/report`} className="hover:text-amber-600">
                  {m.homeTeam.name} {m.homeScore} — {m.awayScore} {m.awayTeam.name}
                </Link>
                <span className="text-xs text-zinc-400">{m.league.name}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
