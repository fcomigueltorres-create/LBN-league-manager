import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { canManageTeam } from "@/lib/auth";
import { sppBalance } from "@/lib/business/spp";
import { Card, PageHeader, Badge, Table, Th, Td, EmptyState, LinkButton } from "@/components/ui";
import { AddPlayerPanel } from "./AddPlayerPanel";
import { StaffPurchasePanel } from "./StaffPurchasePanel";

export const dynamic = "force-dynamic";

const STATUS_TONE: Record<string, "green" | "amber" | "red" | "zinc"> = {
  ACTIVE: "green",
  MISSING_NEXT_GAME: "amber",
  PERMANENT_INJURY: "amber",
  RETIRED: "zinc",
  DEAD: "red",
};

export default async function TeamRosterPage({ params }: { params: Promise<{ teamId: string }> }) {
  const { teamId } = await params;
  const session = await getSession();

  const team = await prisma.team.findUnique({
    where: { id: teamId },
    include: {
      league: true,
      manager: { select: { id: true, name: true, email: true } },
      players: {
        include: { position: true },
        orderBy: { createdAt: "asc" },
      },
      transactions: { orderBy: { createdAt: "desc" }, take: 25 },
    },
  });
  if (!team) notFound();

  const canManage = session ? await canManageTeam(session, teamId) : false;

  const positions = await prisma.position.findMany({
    where: { raceTeamName: team.race },
    orderBy: { cost: "asc" },
  });

  const rosterCount = team.players.filter((p) => p.status !== "DEAD").length;

  return (
    <div>
      <PageHeader
        title={team.name}
        subtitle={`${team.race} · ${team.league.name} · Managed by ${team.manager.name}`}
        actions={<LinkButton href={`/leagues/${team.leagueId}`} variant="secondary">League Overview</LinkButton>}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <h2 className="mb-2 text-sm font-semibold uppercase text-zinc-500">Treasury</h2>
          <p className="text-2xl font-bold text-zinc-900">{team.treasuryBalance.toLocaleString()} gp</p>
        </Card>
        <Card>
          <h2 className="mb-2 text-sm font-semibold uppercase text-zinc-500">Record</h2>
          <p className="text-sm text-zinc-700">
            {team.wins}W – {team.draws}D – {team.losses}L
          </p>
          <p className="text-2xl font-bold text-zinc-900">{team.points} pts</p>
        </Card>
        <Card>
          <h2 className="mb-2 text-sm font-semibold uppercase text-zinc-500">Squad</h2>
          <p className="text-sm text-zinc-700">{rosterCount} / 16 players</p>
          <p className="text-sm text-zinc-700">
            {team.rerolls} rerolls · {team.assistantCoaches} coaches · {team.hasApothecary ? "Apothecary" : "No apothecary"}
          </p>
        </Card>
      </div>

      {canManage && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <AddPlayerPanel teamId={teamId} positions={positions} rosterFull={rosterCount >= 16} />
          <StaffPurchasePanel
            teamId={teamId}
            rerolls={team.rerolls}
            hasApothecary={team.hasApothecary}
          />
        </div>
      )}

      <Card className="mt-6">
        <h2 className="mb-3 text-sm font-semibold uppercase text-zinc-500">Roster</h2>
        {team.players.length === 0 ? (
          <EmptyState message="No players yet." />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Name</Th>
                <Th>Position</Th>
                <Th className="text-center">MA</Th>
                <Th className="text-center">ST</Th>
                <Th className="text-center">AG</Th>
                <Th className="text-center">PA</Th>
                <Th className="text-center">AV</Th>
                <Th className="text-center">SPP</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {team.players.map((p) => (
                <tr key={p.id}>
                  <Td>
                    <Link href={`/players/${p.id}`} className="font-medium hover:text-amber-600">
                      {p.name}
                    </Link>
                  </Td>
                  <Td>{p.position.name}</Td>
                  <Td className="text-center">{p.maCurrent}</Td>
                  <Td className="text-center">{p.stCurrent}</Td>
                  <Td className="text-center">{p.agCurrent}+</Td>
                  <Td className="text-center">{p.paCurrent ? `${p.paCurrent}+` : "-"}</Td>
                  <Td className="text-center">{p.avCurrent}+</Td>
                  <Td className="text-center">{sppBalance(p.sppEarned, p.sppExpended)}</Td>
                  <Td>
                    <Badge tone={STATUS_TONE[p.status] ?? "zinc"}>{p.status.replace(/_/g, " ")}</Badge>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      <Card className="mt-6">
        <h2 className="mb-3 text-sm font-semibold uppercase text-zinc-500">Treasury Transactions</h2>
        {team.transactions.length === 0 ? (
          <EmptyState message="No transactions yet." />
        ) : (
          <ul className="divide-y divide-zinc-100 text-sm">
            {team.transactions.map((t) => (
              <li key={t.id} className="flex items-center justify-between py-2">
                <div>
                  <span className="font-medium text-zinc-800">{t.description}</span>
                  <span className="ml-2 text-xs text-zinc-400">{t.type}</span>
                </div>
                <span className={t.amount >= 0 ? "text-green-700" : "text-red-700"}>
                  {t.amount >= 0 ? "+" : ""}
                  {t.amount.toLocaleString()} gp
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
