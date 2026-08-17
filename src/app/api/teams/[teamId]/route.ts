import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser, canManageTeam, isAdmin } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { toErrorResponse, ApiError } from "@/lib/api";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ teamId: string }> },
) {
  try {
    await requireUser();
    const { teamId } = await params;
    const team = await prisma.team.findUnique({
      where: { id: teamId },
      include: {
        league: true,
        manager: { select: { id: true, name: true, email: true } },
        players: {
          include: { position: true, skills: { include: { skill: true } } },
          orderBy: { createdAt: "asc" },
        },
        transactions: { orderBy: { createdAt: "desc" } },
      },
    });
    if (!team) throw new ApiError("Team not found", 404);
    return NextResponse.json({ team });
  } catch (error) {
    return toErrorResponse(error);
  }
}

// Fields a manager may adjust themselves vs. admin-only fields.
const managerUpdateSchema = z.object({
  name: z.string().min(1).max(200).optional(),
});

const adminUpdateSchema = managerUpdateSchema.extend({
  treasuryBalance: z.number().int().optional(),
  wins: z.number().int().min(0).optional(),
  draws: z.number().int().min(0).optional(),
  losses: z.number().int().min(0).optional(),
  points: z.number().int().min(0).optional(),
  rerolls: z.number().int().min(0).max(8).optional(),
  assistantCoaches: z.number().int().min(0).optional(),
  hasApothecary: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ teamId: string }> },
) {
  try {
    const session = await requireUser();
    const { teamId } = await params;
    const canManage = await canManageTeam(session, teamId);
    if (!canManage) throw new ApiError("Not authorized to edit this team", 403);

    const schema = isAdmin(session) ? adminUpdateSchema : managerUpdateSchema;
    const data = schema.parse(await request.json());

    const team = await prisma.$transaction(async (tx) => {
      const before = await tx.team.findUnique({ where: { id: teamId } });
      if (!before) throw new ApiError("Team not found", 404);
      const updated = await tx.team.update({ where: { id: teamId }, data });
      await writeAuditLog(tx, {
        userId: session.sub,
        entityType: "Team",
        entityId: teamId,
        action: "UPDATE",
        oldValue: before,
        newValue: updated,
      });
      return updated;
    });

    return NextResponse.json({ team });
  } catch (error) {
    return toErrorResponse(error);
  }
}
