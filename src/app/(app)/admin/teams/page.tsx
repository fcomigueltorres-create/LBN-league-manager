import { prisma } from "@/lib/prisma";
import { Card, Table, Th, EmptyState } from "@/components/ui";
import { AdminTeamRow } from "./AdminTeamRow";

export const dynamic = "force-dynamic";

export default async function AdminTeamsPage() {
  const teams = await prisma.team.findMany({
    include: { league: true, manager: { select: { name: true } }, _count: { select: { players: true } } },
    orderBy: { name: "asc" },
  });

  return (
    <Card>
      {teams.length === 0 ? (
        <EmptyState message="No teams yet." />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Team</Th>
              <Th>League</Th>
              <Th>Manager</Th>
              <Th>Players</Th>
              <Th>Treasury</Th>
              <Th>W</Th>
              <Th>D</Th>
              <Th>L</Th>
              <Th>Pts</Th>
              <Th />
            </tr>
          </thead>
          <tbody>
            {teams.map((t) => (
              <AdminTeamRow
                key={t.id}
                team={{
                  id: t.id,
                  name: t.name,
                  leagueName: t.league.name,
                  managerName: t.manager.name,
                  playerCount: t._count.players,
                  treasuryBalance: t.treasuryBalance,
                  wins: t.wins,
                  draws: t.draws,
                  losses: t.losses,
                  points: t.points,
                }}
              />
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}
