import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { toErrorResponse, ApiError } from "@/lib/api";
import { hashPassword } from "@/lib/password";
import { Role } from "@/generated/prisma/enums";

const updateUserSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  role: z.enum(Role).optional(),
  password: z.string().min(8).max(200).optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ userId: string }> },
) {
  try {
    const session = await requireRole("ADMIN");
    const { userId } = await params;
    const data = updateUserSchema.parse(await request.json());

    const user = await prisma.$transaction(async (tx) => {
      const before = await tx.user.findUnique({ where: { id: userId } });
      if (!before) throw new ApiError("User not found", 404);
      const updated = await tx.user.update({
        where: { id: userId },
        data: {
          name: data.name,
          role: data.role,
          passwordHash: data.password ? await hashPassword(data.password) : undefined,
        },
      });
      await writeAuditLog(tx, {
        userId: session.sub,
        entityType: "User",
        entityId: userId,
        action: "UPDATE",
        oldValue: { name: before.name, role: before.role },
        newValue: { name: updated.name, role: updated.role },
      });
      return updated;
    });

    return NextResponse.json({
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ userId: string }> },
) {
  try {
    const session = await requireRole("ADMIN");
    const { userId } = await params;
    if (userId === session.sub) {
      throw new ApiError("You cannot delete your own account", 400);
    }

    await prisma.$transaction(async (tx) => {
      const before = await tx.user.findUnique({ where: { id: userId } });
      if (!before) throw new ApiError("User not found", 404);
      await tx.user.delete({ where: { id: userId } });
      await writeAuditLog(tx, {
        userId: session.sub,
        entityType: "User",
        entityId: userId,
        action: "DELETE",
        oldValue: { email: before.email, name: before.name, role: before.role },
      });
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
