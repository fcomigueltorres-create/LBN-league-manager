import "server-only";
import type { Prisma, AuditAction } from "@/generated/prisma/client";

type DbClient = Prisma.TransactionClient;

export interface AuditLogEntry {
  userId: string | null;
  entityType: string;
  entityId: string;
  action: AuditAction;
  oldValue?: unknown;
  newValue?: unknown;
  reason?: string;
}

/** Writes a single audit log row. Call this inside the same
 * `prisma.$transaction` as the mutation it documents, so the audit trail
 * and the change it describes are committed atomically. */
export async function writeAuditLog(db: DbClient, entry: AuditLogEntry) {
  await db.auditLog.create({
    data: {
      userId: entry.userId,
      entityType: entry.entityType,
      entityId: entry.entityId,
      action: entry.action,
      oldValue: entry.oldValue === undefined ? undefined : (entry.oldValue as object),
      newValue: entry.newValue === undefined ? undefined : (entry.newValue as object),
      reason: entry.reason,
    },
  });
}

export async function writeAuditLogs(db: DbClient, entries: AuditLogEntry[]) {
  for (const entry of entries) {
    await writeAuditLog(db, entry);
  }
}
