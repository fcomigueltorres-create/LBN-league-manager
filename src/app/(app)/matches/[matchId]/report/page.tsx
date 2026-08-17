import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { Card, PageHeader, Badge, EmptyState, LinkButton } from "@/components/ui";
import { RollbackPanel } from "./RollbackPanel";

export const dynamic = "force-dynamic";

export default async function MatchReportViewPage({ params }: { params: Promise<{ matchId: string }> }) {
  const { matchId } = await params;
  const session = await getSession();

  const match = await prisma.match.findUnique({
    where: { id: matchId },
    include: { league: true, homeTeam: true, awayTeam: true },
  });
  if (!match) notFound();

  const report = await prisma.matchReport.findUnique({
    where: { matchId },
    include: {
      submittedBy: { select: { name: true, email: true } },
      playerActions: { include: { player: { select: { name: true } }, team: { select: { name: true } } } },
      sppAwards: { include: { player: { select: { name: true } } } },
    },
  });

  const [injuries, treasuryTransactions, inducementUsages] = report
    ? await Promise.all([
        prisma.injury.findMany({ where: { matchId }, include: { player: { select: { name: true } } } }),
        prisma.treasuryTransaction.findMany({ where: { matchId } }),
        prisma.inducementUsage.findMany({ where: { matchId }, include: { inducement: true, team: { select: { name: true } } } }),
      ])
    : [[], [], []];

  return (
    <div>
      <PageHeader
        title={`${match.homeTeam.name} vs ${match.awayTeam.name}`}
        subtitle={match.league.name}
        actions={<LinkButton href={`/matches/${matchId}`} variant="secondary">Match Detail</LinkButton>}
      />

      {!report ? (
        <Card>
          <EmptyState message="No report has been submitted for this match yet." />
        </Card>
      ) : (
        <div className="flex flex-col gap-6">
          <Card>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xl font-bold text-zinc-900">
                {match.homeScore} — {match.awayScore}
              </span>
              <Badge tone={report.status === "EDITED" ? "amber" : "green"}>{report.status}</Badge>
            </div>
            <p className="text-xs text-zinc-500">
              Submitted by {report.submittedBy.name} on {new Date(report.createdAt).toLocaleString()}
            </p>
            {session?.role === "ADMIN" && <RollbackPanel matchId={matchId} />}
          </Card>

          <Card>
            <h2 className="mb-3 text-sm font-semibold uppercase text-zinc-500">Player Actions</h2>
            {report.playerActions.length === 0 ? (
              <EmptyState message="No notable player actions recorded." />
            ) : (
              <ul className="divide-y divide-zinc-100 text-sm">
                {report.playerActions.map((a) => (
                  <li key={a.id} className="flex justify-between py-1.5">
                    <span>
                      {a.player.name} ({a.team.name})
                    </span>
                    <span className="text-zinc-500">
                      {a.count}x {a.action}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <h2 className="mb-3 text-sm font-semibold uppercase text-zinc-500">SPP Awarded</h2>
            {report.sppAwards.length === 0 ? (
              <EmptyState message="No SPP awarded." />
            ) : (
              <ul className="divide-y divide-zinc-100 text-sm">
                {report.sppAwards.map((s) => (
                  <li key={s.id} className="flex justify-between py-1.5">
                    <span>{s.player.name}</span>
                    <span className="text-zinc-500">
                      +{s.amount} SPP ({s.reason})
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {injuries.length > 0 && (
            <Card>
              <h2 className="mb-3 text-sm font-semibold uppercase text-zinc-500">Injuries</h2>
              <ul className="divide-y divide-zinc-100 text-sm">
                {injuries.map((inj) => (
                  <li key={inj.id} className="flex justify-between py-1.5">
                    <span>{inj.player.name}</span>
                    <span className="text-zinc-500">
                      D16={inj.d16Roll} → {inj.outcome.replace(/_/g, " ")}
                      {inj.permanentEffectStat ? ` (-1 ${inj.permanentEffectStat})` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {inducementUsages.length > 0 && (
            <Card>
              <h2 className="mb-3 text-sm font-semibold uppercase text-zinc-500">Inducements</h2>
              <ul className="divide-y divide-zinc-100 text-sm">
                {inducementUsages.map((u) => (
                  <li key={u.id} className="flex justify-between py-1.5">
                    <span>
                      {u.team.name}: {u.inducement.name} x{u.qty}
                    </span>
                    <span className="text-zinc-500">{u.totalCost.toLocaleString()} gp</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card>
            <h2 className="mb-3 text-sm font-semibold uppercase text-zinc-500">Treasury Changes</h2>
            <ul className="divide-y divide-zinc-100 text-sm">
              {treasuryTransactions.map((t) => (
                <li key={t.id} className="flex justify-between py-1.5">
                  <span>{t.description}</span>
                  <span className={t.amount >= 0 ? "text-green-700" : "text-red-700"}>
                    {t.amount >= 0 ? "+" : ""}
                    {t.amount.toLocaleString()} gp
                  </span>
                </li>
              ))}
            </ul>
          </Card>

          {match.starPlayerNomineePlayerId && (
            <Card>
              <h2 className="mb-1 text-sm font-semibold uppercase text-zinc-500">Star Player Nominee</h2>
              <StarPlayerNominee playerId={match.starPlayerNomineePlayerId} />
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

async function StarPlayerNominee({ playerId }: { playerId: string }) {
  const player = await prisma.player.findUnique({ where: { id: playerId } });
  if (!player) return null;
  return (
    <Link href={`/players/${player.id}`} className="text-sm font-medium text-amber-600 hover:underline">
      {player.name}
    </Link>
  );
}
