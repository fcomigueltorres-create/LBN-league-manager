import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { toErrorResponse } from "@/lib/api";

export async function GET(request: Request) {
  try {
    await requireRole("ADMIN");
    const { searchParams } = new URL(request.url);
    const entityType = searchParams.get("entityType") ?? undefined;
    const entityId = searchParams.get("entityId") ?? undefined;
    const userId = searchParams.get("userId") ?? undefined;
    const limit = Math.min(200, Number(searchParams.get("limit") ?? 100));

    const entries = await prisma.auditLog.findMany({
      where: { entityType, entityId, userId },
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { timestamp: "desc" },
      take: limit,
    });

    return NextResponse.json({ entries });
  } catch (error) {
    return toErrorResponse(error);
  }
}
