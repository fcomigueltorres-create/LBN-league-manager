import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole, requireUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { toErrorResponse } from "@/lib/api";
import { LeagueSystem, LeagueStatus } from "@/generated/prisma/enums";

export async function GET() {
  try {
    await requireUser();
    const leagues = await prisma.league.findMany({
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { teams: true, matches: true } } },
    });
    return NextResponse.json({ leagues });
  } catch (error) {
    return toErrorResponse(error);
  }
}

const createLeagueSchema = z.object({
  name: z.string().min(1).max(200),
  season: z.string().min(1).max(100),
  status: z.enum(LeagueStatus).default("SETUP"),
  racesAvailable: z.array(z.string()).default([]),
  teamBudget: z.number().int().positive(),
  scoringWin: z.number().int().min(0).default(3),
  scoringDraw: z.number().int().min(0).default(1),
  scoringLoss: z.number().int().min(0).default(0),
  tiebreakers: z.array(z.enum(["most_wins", "head_to_head", "td_diff"])).default([]),
  leagueSystem: z.enum(LeagueSystem).default("FREE_MATCH"),
  mvpRules: z.string().default(""),
  playoffPositions: z.number().int().positive().nullable().optional(),
  specialRules: z.array(z.string()).default([]),
  inducementSettings: z
    .array(z.object({ inducementId: z.string(), qtyLimit: z.number().int().min(0) }))
    .default([]),
});

export async function POST(request: Request) {
  try {
    const session = await requireRole("ADMIN");
    const json = await request.json();
    const data = createLeagueSchema.parse(json);

    const league = await prisma.$transaction(async (tx) => {
      const created = await tx.league.create({
        data: {
          name: data.name,
          season: data.season,
          status: data.status,
          racesAvailable: data.racesAvailable,
          teamBudget: data.teamBudget,
          scoringWin: data.scoringWin,
          scoringDraw: data.scoringDraw,
          scoringLoss: data.scoringLoss,
          tiebreakers: data.tiebreakers,
          leagueSystem: data.leagueSystem,
          mvpRules: data.mvpRules,
          playoffPositions: data.playoffPositions ?? null,
          specialRules: data.specialRules,
          inducementSettings: {
            create: data.inducementSettings.map((s) => ({
              inducementId: s.inducementId,
              qtyLimit: s.qtyLimit,
            })),
          },
        },
      });
      await writeAuditLog(tx, {
        userId: session.sub,
        entityType: "League",
        entityId: created.id,
        action: "CREATE",
        newValue: created,
      });
      return created;
    });

    return NextResponse.json({ league }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
