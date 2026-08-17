import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { Card, Table, Th, Td, Badge, EmptyState } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function AdminReportsPage() {
  const reports = await prisma.matchReport.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      submittedBy: { select: { name: true } },
      match: { include: { homeTeam: true, awayTeam: true, league: true } },
    },
    take: 100,
  });

  return (
    <Card>
      {reports.length === 0 ? (
        <EmptyState message="No match reports submitted yet." />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Date</Th>
              <Th>League</Th>
              <Th>Match</Th>
              <Th>Score</Th>
              <Th>Submitted by</Th>
              <Th>Status</Th>
              <Th />
            </tr>
          </thead>
          <tbody>
            {reports.map((r) => (
              <tr key={r.id}>
                <Td>{new Date(r.createdAt).toLocaleDateString()}</Td>
                <Td>{r.match.league.name}</Td>
                <Td>
                  {r.match.homeTeam.name} vs {r.match.awayTeam.name}
                </Td>
                <Td>
                  {r.match.homeScore} — {r.match.awayScore}
                </Td>
                <Td>{r.submittedBy.name}</Td>
                <Td>
                  <Badge tone={r.status === "EDITED" ? "amber" : "green"}>{r.status}</Badge>
                </Td>
                <Td>
                  <Link href={`/matches/${r.matchId}/report`} className="text-amber-600 hover:underline">
                    View / Rollback
                  </Link>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}
