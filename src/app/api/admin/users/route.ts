import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { toErrorResponse, ApiError } from "@/lib/api";
import { hashPassword } from "@/lib/password";
import { Role } from "@/generated/prisma/enums";

export async function GET() {
  try {
    await requireRole("ADMIN");
    const users = await prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      select: { id: true, email: true, name: true, role: true, createdAt: true },
    });
    return NextResponse.json({ users });
  } catch (error) {
    return toErrorResponse(error);
  }
}

const createUserSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1).max(200),
  role: z.enum(Role).default("SPECTATOR"),
  password: z.string().min(8).max(200),
});

export async function POST(request: Request) {
  try {
    const session = await requireRole("ADMIN");
    const data = createUserSchema.parse(await request.json());

    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) throw new ApiError("A user with this email already exists", 409);

    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email: data.email,
          name: data.name,
          role: data.role,
          passwordHash: await hashPassword(data.password),
        },
      });
      await writeAuditLog(tx, {
        userId: session.sub,
        entityType: "User",
        entityId: created.id,
        action: "CREATE",
        newValue: { email: created.email, name: created.name, role: created.role },
      });
      return created;
    });

    return NextResponse.json(
      { user: { id: user.id, email: user.email, name: user.name, role: user.role } },
      { status: 201 },
    );
  } catch (error) {
    return toErrorResponse(error);
  }
}
