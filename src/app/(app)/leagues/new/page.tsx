import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { PageHeader, Card } from "@/components/ui";
import { LeagueForm } from "./LeagueForm";

export const dynamic = "force-dynamic";

export default async function NewLeaguePage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "ADMIN") redirect("/dashboard");

  const rosterTeamNames = await prisma.position.findMany({
    distinct: ["raceTeamName"],
    select: { raceTeamName: true },
    orderBy: { raceTeamName: "asc" },
  });

  return (
    <div>
      <PageHeader title="Create League" subtitle="Configure a new Blood Bowl league" />
      <Card>
        <LeagueForm rosterTeamNames={rosterTeamNames.map((r) => r.raceTeamName)} />
      </Card>
    </div>
  );
}
