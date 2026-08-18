import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser, requireRole, canManageTeam } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { toErrorResponse, ApiError } from "@/lib/api";
import { PlayerStatus } from "@/generated/prisma/enums";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ playerId: string }> },
) {
  try {
    await requireUser();
    const { playerId } = await params;
    const player = await prisma.player.findUnique({
      where: { id: playerId },
      include: {
        position: true,
        team: { select: { id: true, name: true, managerId: true, race: true } },
        skills: { include: { skill: true }, orderBy: { acquiredAt: "asc" } },
        improvements: { include: { skill: true }, orderBy: { createdAt: "asc" } },
        injuries: { orderBy: { createdAt: "desc" } },
        careerEvents: { orderBy: { date: "desc" } },
      },
    });
    if (!player) throw new ApiError("Player not found", 404);
    return NextResponse.json({ player });
  } catch (error) {
    return toErrorResponse(error);
  }
}

// Admin-only direct edits (SPP, status, stats, injuries) per admin panel spec.
const adminUpdateSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  sppEarned: z.number().int().min(0).optional(),
  sppExpended: z.number().int().min(0).optional(),
  status: z.enum(PlayerStatus).optional(),
  maCurrent: z.number().int().min(0).optional(),
  stCurrent: z.number().int().min(0).optional(),
  agCurrent: z.number().int().min(1).optional(),
  paCurrent: z.number().int().min(1).nullable().optional(),
  avCurrent: z.number().int().min(1).optional(),
  missingGamesRemaining: z.number().int().min(0).optional(),
  nigglingInjuries: z.number().int().min(0).optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ playerId: string }> },
) {
  try {
    const session = await requireRole("ADMIN");
    const { playerId } = await params;
    const data = adminUpdateSchema.parse(await request.json());

    const player = await prisma.$transaction(async (tx) => {
      const before = await tx.player.findUnique({ where: { id: playerId } });
      if (!before) throw new ApiError("Player not found", 404);
      const updated = await tx.player.update({ where: { id: playerId }, data });
      await writeAuditLog(tx, {
        userId: session.sub,
        entityType: "Player",
        entityId: playerId,
        action: "UPDATE",
        oldValue: before,
        newValue: updated,
        reason: "Admin panel edit",
      });
      return updated;
    });

    return NextResponse.json({ player });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ playerId: string }> },
) {
  try {
    const session = await requireUser();
    const { playerId } = await params;
    const player = await prisma.player.findUnique({ where: { id: playerId } });
    if (!player) throw new ApiError("Player not found", 404);
    if (!(await canManageTeam(session, player.teamId))) {
      throw new ApiError("Not authorized to remove this player", 403);
    }

    await prisma.$transaction(async (tx) => {
      await tx.player.update({ where: { id: playerId }, data: { status: "RETIRED" } });
      await writeAuditLog(tx, {
        userId: session.sub,
        entityType: "Player",
        entityId: playerId,
        action: "UPDATE",
        oldValue: player,
        newValue: { ...player, status: "RETIRED" },
        reason: "Retired from roster",
      });
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
