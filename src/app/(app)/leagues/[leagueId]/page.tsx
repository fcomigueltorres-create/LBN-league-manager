import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { getLeagueStandingsData } from "@/lib/services/leagueStandings";
import { Card, PageHeader, Badge, Table, Th, Td, EmptyState, LinkButton } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function LeagueOverviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ leagueId: string }>;
  searchParams: Promise<{ round?: string }>;
}) {
  const { leagueId } = await params;
  const { round } = await searchParams;
  const session = await getSession();

  const data = await getLeagueStandingsData(leagueId);
  if (!data) notFound();
  const { league, standings, tdLeaders, casualtyLeaders, teamTdLeaders, teamCasualtyLeaders } = data;

  const matches = await prisma.match.findMany({
    where: { leagueId },
    include: { homeTeam: true, awayTeam: true, matchReport: { select: { id: true } } },
    orderBy: [{ round: "asc" }, { scheduledDate: "asc" }],
  });

  const rounds = [...new Set(matches.map((m) => m.round).filter((r): r is number => r !== null))].sort(
    (a, b) => a - b,
  );
  const selectedRound = round ? Number(round) : null;
  const visibleMatches = selectedRound ? matches.filter((m) => m.round === selectedRound) : matches;

  return (
    <div>
      <PageHeader
        title={league.name}
        subtitle={`${league.season} · ${league.leagueSystem.replace("_", " ")} · ${league.status}`}
        actions={
          session?.role === "ADMIN" ? (
            <LinkButton href={`/teams/new?leagueId=${league.id}`}>+ Add Team</LinkButton>
          ) : session?.role === "MANAGER" ? (
            <LinkButton href={`/teams/new?leagueId=${league.id}`}>+ Create Team</LinkButton>
          ) : undefined
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="mb-3 text-sm font-semibold uppercase text-zinc-500">Standings</h2>
          {standings.length === 0 ? (
            <EmptyState message="No teams have joined this league yet." />
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>#</Th>
                  <Th>Team</Th>
                  <Th className="text-center">P</Th>
                  <Th className="text-center">W</Th>
                  <Th className="text-center">D</Th>
                  <Th className="text-center">L</Th>
                  <Th className="text-center">Pts</Th>
                  <Th className="text-center">GF</Th>
                  <Th className="text-center">GA</Th>
                  <Th className="text-center">GD</Th>
                </tr>
              </thead>
              <tbody>
                {standings.map((row) => (
                  <tr key={row.teamId}>
                    <Td>{row.position}</Td>
                    <Td>
                      <Link href={`/teams/${row.teamId}`} className="font-medium hover:text-amber-600">
                        {row.teamName}
                      </Link>
                    </Td>
                    <Td className="text-center">{row.played}</Td>
                    <Td className="text-center">{row.wins}</Td>
                    <Td className="text-center">{row.draws}</Td>
                    <Td className="text-center">{row.losses}</Td>
                    <Td className="text-center font-semibold">{row.points}</Td>
                    <Td className="text-center">{row.goalsFor}</Td>
                    <Td className="text-center">{row.goalsAgainst}</Td>
                    <Td className="text-center">{row.goalDifference}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>

        <div className="flex flex-col gap-4">
          <Card>
            <h2 className="mb-3 text-sm font-semibold uppercase text-zinc-500">TD Leaders</h2>
            <LeaderList items={tdLeaders.map((p) => ({ label: `${p.playerName} (${p.teamName})`, value: p.touchdowns }))} />
          </Card>
          <Card>
            <h2 className="mb-3 text-sm font-semibold uppercase text-zinc-500">Casualty Leaders</h2>
            <LeaderList
              items={casualtyLeaders.map((p) => ({ label: `${p.playerName} (${p.teamName})`, value: p.casualtiesCaused }))}
            />
          </Card>
          <Card>
            <h2 className="mb-3 text-sm font-semibold uppercase text-zinc-500">Team TD Leaders</h2>
            <LeaderList items={teamTdLeaders.map((t) => ({ label: t.teamName, value: t.total }))} />
          </Card>
          <Card>
            <h2 className="mb-3 text-sm font-semibold uppercase text-zinc-500">Team Casualty Leaders</h2>
            <LeaderList items={teamCasualtyLeaders.map((t) => ({ label: t.teamName, value: t.total }))} />
          </Card>
        </div>
      </div>

      <Card className="mt-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold uppercase text-zinc-500">Fixtures</h2>
          {rounds.length > 0 && (
            <div className="flex flex-wrap gap-1 text-xs">
              <Link
                href={`/leagues/${leagueId}`}
                className={`rounded-full px-2.5 py-1 ${!selectedRound ? "bg-amber-600 text-white" : "border border-zinc-300 text-zinc-600"}`}
              >
                All
              </Link>
              {rounds.map((r) => (
                <Link
                  key={r}
                  href={`/leagues/${leagueId}?round=${r}`}
                  className={`rounded-full px-2.5 py-1 ${selectedRound === r ? "bg-amber-600 text-white" : "border border-zinc-300 text-zinc-600"}`}
                >
                  Round {r}
                </Link>
              ))}
            </div>
          )}
        </div>
        {visibleMatches.length === 0 ? (
          <EmptyState message="No fixtures scheduled." />
        ) : (
          <ul className="divide-y divide-zinc-100 text-sm">
            {visibleMatches.map((m) => (
              <li key={m.id} className="flex items-center justify-between py-2">
                <Link href={`/matches/${m.id}`} className="hover:text-amber-600">
                  {m.round ? `R${m.round}: ` : ""}
                  {m.homeTeam.name}
                  {m.status === "COMPLETED" ? ` ${m.homeScore} — ${m.awayScore} ` : " vs "}
                  {m.awayTeam.name}
                </Link>
                <Badge tone={m.status === "COMPLETED" ? "green" : "zinc"}>{m.status}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function LeaderList({ items }: { items: { label: string; value: number }[] }) {
  if (items.length === 0 || items.every((i) => i.value === 0)) {
    return <EmptyState message="No data yet." />;
  }
  return (
    <ol className="space-y-1 text-sm">
      {items
        .filter((i) => i.value > 0)
        .slice(0, 5)
        .map((item, i) => (
          <li key={i} className="flex justify-between text-zinc-700">
            <span>{item.label}</span>
            <span className="font-medium text-zinc-900">{item.value}</span>
          </li>
        ))}
    </ol>
  );
}
