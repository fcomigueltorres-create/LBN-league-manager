import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { PageHeader, Card, EmptyState } from "@/components/ui";
import { TeamForm } from "./TeamForm";

export const dynamic = "force-dynamic";

export default async function NewTeamPage({
  searchParams,
}: {
  searchParams: Promise<{ leagueId?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "MANAGER" && session.role !== "ADMIN") redirect("/dashboard");

  const { leagueId } = await searchParams;
  const leagues = await prisma.league.findMany({
    where: leagueId ? { id: leagueId } : { status: { not: "COMPLETE" } },
    orderBy: { createdAt: "desc" },
  });

  if (leagues.length === 0) {
    return (
      <div>
        <PageHeader title="Create Team" />
        <Card>
          <EmptyState message="No open leagues available. Ask an admin to create one first." />
        </Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Create Team" subtitle="Pick a league and race, then build your roster." />
      <Card>
        <TeamForm
          leagues={leagues.map((l) => ({ id: l.id, name: l.name, racesAvailable: l.racesAvailable }))}
          defaultLeagueId={leagueId}
        />
      </Card>
    </div>
  );
}
