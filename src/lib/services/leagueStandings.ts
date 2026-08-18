import "server-only";
import { prisma } from "@/lib/prisma";
import {
  sortStandings,
  topPlayersByTouchdowns,
  topPlayersByCasualties,
  topTeamsByTotal,
  type TeamRecord,
  type Tiebreaker,
} from "@/lib/business/standings";

export async function getLeagueStandingsData(leagueId: string) {
  const league = await prisma.league.findUnique({ where: { id: leagueId } });
  if (!league) return null;

  const teams = await prisma.team.findMany({
    where: { leagueId },
    include: {
      players: {
        select: { id: true, name: true, touchdowns: true, casualtiesCaused: true },
      },
    },
  });

  const completedMatches = await prisma.match.findMany({
    where: { leagueId, status: "COMPLETED" },
  });

  const goalsByTeam = new Map<string, { for: number; against: number; played: number }>();
  for (const team of teams) goalsByTeam.set(team.id, { for: 0, against: 0, played: 0 });
  for (const m of completedMatches) {
    const home = goalsByTeam.get(m.homeTeamId);
    const away = goalsByTeam.get(m.awayTeamId);
    if (home) {
      home.for += m.homeScore ?? 0;
      home.against += m.awayScore ?? 0;
      home.played += 1;
    }
    if (away) {
      away.for += m.awayScore ?? 0;
      away.against += m.homeScore ?? 0;
      away.played += 1;
    }
  }

  const headToHeadPoints = new Map<string, number>();
  for (const m of completedMatches) {
    if (m.homeResult === "WIN") {
      headToHeadPoints.set(`${m.homeTeamId}:${m.awayTeamId}`, league.scoringWin);
    } else if (m.awayResult === "WIN") {
      headToHeadPoints.set(`${m.awayTeamId}:${m.homeTeamId}`, league.scoringWin);
    }
  }

  const records: TeamRecord[] = teams.map((t) => {
    const g = goalsByTeam.get(t.id)!;
    return {
      teamId: t.id,
      teamName: t.name,
      played: g.played,
      wins: t.wins,
      draws: t.draws,
      losses: t.losses,
      points: t.points,
      goalsFor: g.for,
      goalsAgainst: g.against,
    };
  });

  const standings = sortStandings(
    records,
    league.tiebreakers as Tiebreaker[],
    (a, b) => headToHeadPoints.get(`${a}:${b}`) ?? 0,
  );

  const tdLeaders = topPlayersByTouchdowns(
    teams.flatMap((t) =>
      t.players.map((p) => ({
        playerId: p.id,
        playerName: p.name,
        teamId: t.id,
        teamName: t.name,
        touchdowns: p.touchdowns,
      })),
    ),
  );

  const casualtyLeaders = topPlayersByCasualties(
    teams.flatMap((t) =>
      t.players.map((p) => ({
        playerId: p.id,
        playerName: p.name,
        teamId: t.id,
        teamName: t.name,
        casualtiesCaused: p.casualtiesCaused,
      })),
    ),
  );

  const teamTdLeaders = topTeamsByTotal(
    teams.map((t) => ({
      teamId: t.id,
      teamName: t.name,
      total: t.players.reduce((sum, p) => sum + p.touchdowns, 0),
    })),
  );

  const teamCasualtyLeaders = topTeamsByTotal(
    teams.map((t) => ({
      teamId: t.id,
      teamName: t.name,
      total: t.players.reduce((sum, p) => sum + p.casualtiesCaused, 0),
    })),
  );

  return { league, standings, tdLeaders, casualtyLeaders, teamTdLeaders, teamCasualtyLeaders };
}
