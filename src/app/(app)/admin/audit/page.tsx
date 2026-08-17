import { prisma } from "@/lib/prisma";
import { Card, Table, Th, Td, Badge, EmptyState, LinkButton } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<{ entityType?: string }>;
}) {
  const { entityType } = await searchParams;

  const entries = await prisma.auditLog.findMany({
    where: entityType ? { entityType } : undefined,
    include: { user: { select: { name: true, email: true } } },
    orderBy: { timestamp: "desc" },
    take: 150,
  });

  const entityTypes = ["League", "Team", "Player", "Match", "MatchReport", "User"];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1 text-xs">
          <a
            href="/admin/audit"
            className={`rounded-full px-2.5 py-1 ${!entityType ? "bg-amber-600 text-white" : "border border-zinc-300 text-zinc-600"}`}
          >
            All
          </a>
          {entityTypes.map((t) => (
            <a
              key={t}
              href={`/admin/audit?entityType=${t}`}
              className={`rounded-full px-2.5 py-1 ${entityType === t ? "bg-amber-600 text-white" : "border border-zinc-300 text-zinc-600"}`}
            >
              {t}
            </a>
          ))}
        </div>
        <LinkButton href="/api/admin/export/audit" variant="secondary">
          Export CSV
        </LinkButton>
      </div>

      <Card>
        {entries.length === 0 ? (
          <EmptyState message="No audit entries yet." />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Timestamp</Th>
                <Th>User</Th>
                <Th>Entity</Th>
                <Th>Action</Th>
                <Th>Reason</Th>
              </tr>
            </thead>
            <tbody>
              {entries.map((e) => (
                <tr key={e.id}>
                  <Td className="whitespace-nowrap">{new Date(e.timestamp).toLocaleString()}</Td>
                  <Td>{e.user?.name ?? "system"}</Td>
                  <Td>
                    {e.entityType} <span className="text-zinc-400">#{e.entityId.slice(0, 8)}</span>
                  </Td>
                  <Td>
                    <Badge tone={e.action === "DELETE" || e.action === "ROLLBACK" ? "red" : e.action === "CREATE" ? "green" : "blue"}>
                      {e.action}
                    </Badge>
                  </Td>
                  <Td>{e.reason ?? "-"}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </div>
  );
}
