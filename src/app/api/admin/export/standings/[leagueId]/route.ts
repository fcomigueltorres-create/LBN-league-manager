import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { toErrorResponse, ApiError } from "@/lib/api";
import { sortStandings, type TeamRecord, type Tiebreaker } from "@/lib/business/standings";
import { generateSimpleTablePdf } from "@/lib/export/pdf";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ leagueId: string }> },
) {
  try {
    await requireUser();
    const { leagueId } = await params;
    const league = await prisma.league.findUnique({ where: { id: leagueId } });
    if (!league) throw new ApiError("League not found", 404);

    const teams = await prisma.team.findMany({ where: { leagueId } });
    const completedMatches = await prisma.match.findMany({ where: { leagueId, status: "COMPLETED" } });

    const goals = new Map<string, { for: number; against: number }>();
    for (const t of teams) goals.set(t.id, { for: 0, against: 0 });
    for (const m of completedMatches) {
      goals.get(m.homeTeamId)!.for += m.homeScore ?? 0;
      goals.get(m.homeTeamId)!.against += m.awayScore ?? 0;
      goals.get(m.awayTeamId)!.for += m.awayScore ?? 0;
      goals.get(m.awayTeamId)!.against += m.homeScore ?? 0;
    }

    const records: TeamRecord[] = teams.map((t) => ({
      teamId: t.id,
      teamName: t.name,
      played: t.wins + t.draws + t.losses,
      wins: t.wins,
      draws: t.draws,
      losses: t.losses,
      points: t.points,
      goalsFor: goals.get(t.id)!.for,
      goalsAgainst: goals.get(t.id)!.against,
    }));
    const standings = sortStandings(records, league.tiebreakers as Tiebreaker[]);

    const pdf = await generateSimpleTablePdf({
      title: `${league.name} — Standings`,
      subtitle: league.season,
      columns: [
        { header: "#", width: 25 },
        { header: "Team", width: 180 },
        { header: "P", width: 30 },
        { header: "W", width: 30 },
        { header: "D", width: 30 },
        { header: "L", width: 30 },
        { header: "Pts", width: 35 },
        { header: "GF", width: 35 },
        { header: "GA", width: 35 },
        { header: "GD", width: 35 },
      ],
      rows: standings.map((s) => [
        String(s.position),
        s.teamName,
        String(s.played),
        String(s.wins),
        String(s.draws),
        String(s.losses),
        String(s.points),
        String(s.goalsFor),
        String(s.goalsAgainst),
        String(s.goalDifference),
      ]),
    });

    return new Response(new Blob([new Uint8Array(pdf)]), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${league.name.replace(/[^a-z0-9]+/gi, "-")}-standings.pdf"`,
      },
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
