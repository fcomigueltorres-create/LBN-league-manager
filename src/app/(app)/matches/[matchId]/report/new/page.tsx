import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { canActForTeam } from "@/lib/auth";
import { PageHeader, Card } from "@/components/ui";
import { MatchReportForm } from "./MatchReportForm";

export const dynamic = "force-dynamic";

export default async function NewMatchReportPage({ params }: { params: Promise<{ matchId: string }> }) {
  const { matchId } = await params;
  const session = await getSession();
  if (!session) redirect("/login");

  const match = await prisma.match.findUnique({
    where: { id: matchId },
    include: {
      homeTeam: { include: { players: { where: { status: { not: "DEAD" } }, include: { position: true } } } },
      awayTeam: { include: { players: { where: { status: { not: "DEAD" } }, include: { position: true } } } },
    },
  });
  if (!match) notFound();
  if (match.status === "COMPLETED") redirect(`/matches/${matchId}/report`);

  const canReport =
    (await canActForTeam(session, match.homeTeamId)) || (await canActForTeam(session, match.awayTeamId));
  if (!canReport) redirect(`/matches/${matchId}`);

  const inducements = await prisma.inducement.findMany({ orderBy: { name: "asc" } });

  return (
    <div>
      <PageHeader title="Submit Match Report" subtitle={`${match.homeTeam.name} vs ${match.awayTeam.name}`} />
      <Card>
        <MatchReportForm
          matchId={matchId}
          homeTeam={{ id: match.homeTeam.id, name: match.homeTeam.name, players: match.homeTeam.players.map((p) => ({ id: p.id, name: p.name, position: p.position.name })) }}
          awayTeam={{ id: match.awayTeam.id, name: match.awayTeam.name, players: match.awayTeam.players.map((p) => ({ id: p.id, name: p.name, position: p.position.name })) }}
          inducements={inducements.map((i) => ({ id: i.id, name: i.name, costPerUnit: i.costPerUnit, maxQty: i.maxQty }))}
        />
      </Card>
    </div>
  );
}
