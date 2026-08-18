import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole, requireUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { toErrorResponse, ApiError } from "@/lib/api";
import { LeagueSystem, LeagueStatus } from "@/generated/prisma/enums";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ leagueId: string }> },
) {
  try {
    await requireUser();
    const { leagueId } = await params;
    const league = await prisma.league.findUnique({
      where: { id: leagueId },
      include: {
        teams: { orderBy: { name: "asc" } },
        matches: { orderBy: [{ round: "asc" }, { scheduledDate: "asc" }] },
        inducementSettings: { include: { inducement: true } },
      },
    });
    if (!league) throw new ApiError("League not found", 404);
    return NextResponse.json({ league });
  } catch (error) {
    return toErrorResponse(error);
  }
}

const updateLeagueSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  season: z.string().min(1).max(100).optional(),
  status: z.enum(LeagueStatus).optional(),
  racesAvailable: z.array(z.string()).optional(),
  teamBudget: z.number().int().positive().optional(),
  scoringWin: z.number().int().min(0).optional(),
  scoringDraw: z.number().int().min(0).optional(),
  scoringLoss: z.number().int().min(0).optional(),
  tiebreakers: z.array(z.enum(["most_wins", "head_to_head", "td_diff"])).optional(),
  leagueSystem: z.enum(LeagueSystem).optional(),
  mvpRules: z.string().optional(),
  playoffPositions: z.number().int().positive().nullable().optional(),
  specialRules: z.array(z.string()).optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ leagueId: string }> },
) {
  try {
    const session = await requireRole("ADMIN");
    const { leagueId } = await params;
    const data = updateLeagueSchema.parse(await request.json());

    const league = await prisma.$transaction(async (tx) => {
      const before = await tx.league.findUnique({ where: { id: leagueId } });
      if (!before) throw new ApiError("League not found", 404);
      const updated = await tx.league.update({ where: { id: leagueId }, data });
      await writeAuditLog(tx, {
        userId: session.sub,
        entityType: "League",
        entityId: leagueId,
        action: "UPDATE",
        oldValue: before,
        newValue: updated,
      });
      return updated;
    });

    return NextResponse.json({ league });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ leagueId: string }> },
) {
  try {
    const session = await requireRole("ADMIN");
    const { leagueId } = await params;

    await prisma.$transaction(async (tx) => {
      const before = await tx.league.findUnique({ where: { id: leagueId } });
      if (!before) throw new ApiError("League not found", 404);
      await tx.league.delete({ where: { id: leagueId } });
      await writeAuditLog(tx, {
        userId: session.sub,
        entityType: "League",
        entityId: leagueId,
        action: "DELETE",
        oldValue: before,
      });
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
