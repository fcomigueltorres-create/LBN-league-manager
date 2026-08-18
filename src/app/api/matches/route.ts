import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole, requireUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { toErrorResponse, ApiError } from "@/lib/api";
import { MatchFormat } from "@/generated/prisma/enums";

export async function GET(request: Request) {
  try {
    await requireUser();
    const { searchParams } = new URL(request.url);
    const leagueId = searchParams.get("leagueId") ?? undefined;
    const teamId = searchParams.get("teamId") ?? undefined;
    const matches = await prisma.match.findMany({
      where: {
        leagueId,
        ...(teamId ? { OR: [{ homeTeamId: teamId }, { awayTeamId: teamId }] } : {}),
      },
      include: {
        homeTeam: { select: { id: true, name: true } },
        awayTeam: { select: { id: true, name: true } },
        matchReport: { select: { id: true, status: true } },
      },
      orderBy: [{ round: "asc" }, { scheduledDate: "asc" }],
    });
    return NextResponse.json({ matches });
  } catch (error) {
    return toErrorResponse(error);
  }
}

const createMatchSchema = z.object({
  leagueId: z.string().min(1),
  homeTeamId: z.string().min(1),
  awayTeamId: z.string().min(1),
  round: z.number().int().positive().optional(),
  scheduledDate: z.string().datetime().optional(),
  format: z.enum(MatchFormat).default("LEAGUE"),
});

export async function POST(request: Request) {
  try {
    const session = await requireRole("ADMIN");
    const data = createMatchSchema.parse(await request.json());
    if (data.homeTeamId === data.awayTeamId) {
      throw new ApiError("A team cannot play itself", 400);
    }

    const match = await prisma.$transaction(async (tx) => {
      const created = await tx.match.create({
        data: {
          leagueId: data.leagueId,
          homeTeamId: data.homeTeamId,
          awayTeamId: data.awayTeamId,
          round: data.round,
          scheduledDate: data.scheduledDate ? new Date(data.scheduledDate) : undefined,
          format: data.format,
        },
      });
      await writeAuditLog(tx, {
        userId: session.sub,
        entityType: "Match",
        entityId: created.id,
        action: "CREATE",
        newValue: created,
      });
      return created;
    });

    return NextResponse.json({ match }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
