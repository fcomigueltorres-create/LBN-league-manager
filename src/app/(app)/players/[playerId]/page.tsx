import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { canManageTeam } from "@/lib/auth";
import { sppBalance } from "@/lib/business/spp";
import { Card, PageHeader, Badge, EmptyState, LinkButton } from "@/components/ui";
import { ProgressionPanel } from "./ProgressionPanel";

export const dynamic = "force-dynamic";

export default async function PlayerPage({ params }: { params: Promise<{ playerId: string }> }) {
  const { playerId } = await params;
  const session = await getSession();

  const player = await prisma.player.findUnique({
    where: { id: playerId },
    include: {
      position: true,
      team: { select: { id: true, name: true } },
      skills: { include: { skill: true }, orderBy: { acquiredAt: "asc" } },
      improvements: { include: { skill: true }, orderBy: { createdAt: "asc" } },
      injuries: { orderBy: { createdAt: "desc" } },
      careerEvents: { orderBy: { date: "desc" }, take: 20 },
    },
  });
  if (!player) notFound();

  const canManage = session ? await canManageTeam(session, player.teamId) : false;
  const allSkills = await prisma.skill.findMany({ orderBy: [{ category: "asc" }, { name: "asc" }] });
  const balance = sppBalance(player.sppEarned, player.sppExpended);

  const accessByCategory: Record<string, string> = {
    GENERAL: player.position.accessGeneral,
    AGILITY: player.position.accessAgility,
    STRENGTH: player.position.accessStrength,
    PASSING: player.position.accessPassing,
    DEVIOUS: player.position.accessDevious,
    MUTATION: player.position.accessMutation,
    TRAITS: "NONE",
  };

  return (
    <div>
      <PageHeader
        title={player.name}
        subtitle={`${player.position.name} · ${player.team.name}`}
        actions={<LinkButton href={`/teams/${player.team.id}`} variant="secondary">Back to Roster</LinkButton>}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <h2 className="mb-2 text-sm font-semibold uppercase text-zinc-500">Stats</h2>
          <dl className="grid grid-cols-5 gap-2 text-center text-sm">
            <StatBox label="MA" value={player.maCurrent} base={player.position.ma} />
            <StatBox label="ST" value={player.stCurrent} base={player.position.st} />
            <StatBox label="AG" value={`${player.agCurrent}+`} base={`${player.position.ag}+`} />
            <StatBox label="PA" value={player.paCurrent ? `${player.paCurrent}+` : "-"} base={player.position.pa ? `${player.position.pa}+` : "-"} />
            <StatBox label="AV" value={`${player.avCurrent}+`} base={`${player.position.av}+`} />
          </dl>
        </Card>
        <Card>
          <h2 className="mb-2 text-sm font-semibold uppercase text-zinc-500">SPP</h2>
          <p className="text-2xl font-bold text-zinc-900">{balance} available</p>
          <p className="text-xs text-zinc-500">{player.sppEarned} earned · {player.sppExpended} spent</p>
        </Card>
        <Card>
          <h2 className="mb-2 text-sm font-semibold uppercase text-zinc-500">Status</h2>
          <Badge tone={player.status === "ACTIVE" ? "green" : player.status === "DEAD" ? "red" : "amber"}>
            {player.status.replace(/_/g, " ")}
          </Badge>
          <p className="mt-2 text-xs text-zinc-500">
            {player.gamesPlayed} games · {player.touchdowns} TD · {player.casualtiesCaused} cas · {player.interceptions} int
          </p>
          {player.nigglingInjuries > 0 && (
            <p className="mt-1 text-xs text-amber-600">{player.nigglingInjuries} niggling injury(s)</p>
          )}
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-sm font-semibold uppercase text-zinc-500">Skills</h2>
          {player.skills.length === 0 ? (
            <EmptyState message="No skills yet." />
          ) : (
            <ul className="flex flex-wrap gap-2">
              {player.skills.map((s) => (
                <li key={s.id}>
                  <Badge tone={s.source === "INNATE" ? "zinc" : "blue"}>{s.skill.name}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <h2 className="mb-3 text-sm font-semibold uppercase text-zinc-500">Injuries</h2>
          {player.injuries.length === 0 ? (
            <EmptyState message="No injuries recorded." />
          ) : (
            <ul className="space-y-2 text-sm">
              {player.injuries.map((inj) => (
                <li key={inj.id} className="flex justify-between">
                  <span>{inj.outcome.replace(/_/g, " ")}</span>
                  <span className="text-xs text-zinc-400">{new Date(inj.createdAt).toLocaleDateString()}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {canManage && (
        <div className="mt-6">
          <ProgressionPanel
            playerId={player.id}
            sppBalance={balance}
            accessByCategory={accessByCategory}
            knownSkillIds={player.skills.map((s) => s.skillId)}
            allSkills={allSkills.map((s) => ({ id: s.id, name: s.name, category: s.category }))}
            currentStats={{
              MA: player.maCurrent,
              ST: player.stCurrent,
              AG: player.agCurrent,
              PA: player.paCurrent,
              AV: player.avCurrent,
            }}
          />
        </div>
      )}

      <Card className="mt-6">
        <h2 className="mb-3 text-sm font-semibold uppercase text-zinc-500">Career History</h2>
        {player.careerEvents.length === 0 ? (
          <EmptyState message="No career events yet." />
        ) : (
          <ul className="divide-y divide-zinc-100 text-sm">
            {player.careerEvents.map((e) => (
              <li key={e.id} className="flex justify-between py-2">
                <span>
                  <Link href={`/matches/${e.matchId}`} className="hover:text-amber-600">
                    {e.action}
                  </Link>
                  {e.description && <span className="ml-2 text-zinc-500">{e.description}</span>}
                </span>
                <span className="text-xs text-zinc-400">{new Date(e.date).toLocaleDateString()}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function StatBox({ label, value, base }: { label: string; value: string | number; base: string | number }) {
  const improved = String(value) !== String(base);
  return (
    <div className="rounded-md bg-zinc-50 py-2">
      <div className="text-xs text-zinc-400">{label}</div>
      <div className={`text-lg font-bold ${improved ? "text-amber-600" : "text-zinc-900"}`}>{value}</div>
    </div>
  );
}
