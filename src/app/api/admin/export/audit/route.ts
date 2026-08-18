import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { toErrorResponse } from "@/lib/api";
import { toCsv } from "@/lib/export/csv";

export async function GET() {
  try {
    await requireRole("ADMIN");
    const entries = await prisma.auditLog.findMany({
      include: { user: { select: { email: true } } },
      orderBy: { timestamp: "desc" },
      take: 5000,
    });

    const csv = toCsv(
      entries.map((e) => ({
        timestamp: e.timestamp.toISOString(),
        user: e.user?.email ?? "system",
        entityType: e.entityType,
        entityId: e.entityId,
        action: e.action,
        reason: e.reason ?? "",
        oldValue: e.oldValue,
        newValue: e.newValue,
      })),
      ["timestamp", "user", "entityType", "entityId", "action", "reason", "oldValue", "newValue"],
    );

    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="audit-log-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
