import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { canActForTeam } from "@/lib/auth";
import { Card, PageHeader, Badge, LinkButton } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function MatchPage({ params }: { params: Promise<{ matchId: string }> }) {
  const { matchId } = await params;
  const session = await getSession();

  const match = await prisma.match.findUnique({
    where: { id: matchId },
    include: {
      league: true,
      homeTeam: true,
      awayTeam: true,
      matchReport: { select: { id: true } },
    },
  });
  if (!match) notFound();

  const canReport = session
    ? (await canActForTeam(session, match.homeTeamId)) || (await canActForTeam(session, match.awayTeamId))
    : false;

  return (
    <div>
      <PageHeader
        title={`${match.homeTeam.name} vs ${match.awayTeam.name}`}
        subtitle={`${match.league.name}${match.round ? ` · Round ${match.round}` : ""}`}
      />
      <Card>
        <div className="mb-4 flex items-center justify-between">
          <Badge tone={match.status === "COMPLETED" ? "green" : "zinc"}>{match.status}</Badge>
          {match.status === "COMPLETED" && (
            <span className="text-xl font-bold text-zinc-900">
              {match.homeScore} — {match.awayScore}
            </span>
          )}
        </div>
        <div className="flex gap-2">
          {match.matchReport ? (
            <LinkButton href={`/matches/${match.id}/report`}>View Report</LinkButton>
          ) : (
            canReport && <LinkButton href={`/matches/${match.id}/report/new`}>Submit Report</LinkButton>
          )}
        </div>
      </Card>
    </div>
  );
}
