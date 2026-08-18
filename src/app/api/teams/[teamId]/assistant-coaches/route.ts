import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser, canManageTeam } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { toErrorResponse, ApiError } from "@/lib/api";

const schema = z.object({ userId: z.string().min(1) });

export async function POST(
  request: Request,
  { params }: { params: Promise<{ teamId: string }> },
) {
  try {
    const session = await requireUser();
    const { teamId } = await params;
    if (!(await canManageTeam(session, teamId))) {
      throw new ApiError("Not authorized to manage this team's staff", 403);
    }
    const { userId } = schema.parse(await request.json());

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.role !== "ASSISTANT_COACH") {
      throw new ApiError("Target user must have the Assistant Coach role", 400);
    }

    const link = await prisma.$transaction(async (tx) => {
      const created = await tx.teamAssistantCoach.create({ data: { teamId, userId } });
      await writeAuditLog(tx, {
        userId: session.sub,
        entityType: "Team",
        entityId: teamId,
        action: "UPDATE",
        reason: `Assigned assistant coach ${user.email}`,
      });
      return created;
    });

    return NextResponse.json({ link }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ teamId: string }> },
) {
  try {
    const session = await requireUser();
    const { teamId } = await params;
    if (!(await canManageTeam(session, teamId))) {
      throw new ApiError("Not authorized to manage this team's staff", 403);
    }
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");
    if (!userId) throw new ApiError("userId query parameter is required", 400);

    await prisma.$transaction(async (tx) => {
      await tx.teamAssistantCoach.delete({ where: { teamId_userId: { teamId, userId } } });
      await writeAuditLog(tx, {
        userId: session.sub,
        entityType: "Team",
        entityId: teamId,
        action: "UPDATE",
        reason: `Removed assistant coach ${userId}`,
      });
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
