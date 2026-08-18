import { prisma } from "@/lib/prisma";
import { Card, Table, Th, EmptyState } from "@/components/ui";
import { AdminPlayerRow } from "./AdminPlayerRow";

export const dynamic = "force-dynamic";

export default async function AdminPlayersPage() {
  const players = await prisma.player.findMany({
    include: { team: { select: { name: true } }, position: { select: { name: true } } },
    orderBy: { name: "asc" },
    take: 300,
  });

  return (
    <Card>
      {players.length === 0 ? (
        <EmptyState message="No players yet." />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Name</Th>
              <Th>Team</Th>
              <Th>Position</Th>
              <Th>SPP Earned</Th>
              <Th>SPP Spent</Th>
              <Th>Status</Th>
              <Th />
            </tr>
          </thead>
          <tbody>
            {players.map((p) => (
              <AdminPlayerRow
                key={p.id}
                player={{
                  id: p.id,
                  name: p.name,
                  teamName: p.team.name,
                  positionName: p.position.name,
                  sppEarned: p.sppEarned,
                  sppExpended: p.sppExpended,
                  status: p.status,
                }}
              />
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}
