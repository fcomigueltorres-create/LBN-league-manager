import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { toErrorResponse, ApiError } from "@/lib/api";
import { generateSimpleTablePdf } from "@/lib/export/pdf";
import { sppBalance } from "@/lib/business/spp";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ teamId: string }> },
) {
  try {
    await requireUser();
    const { teamId } = await params;
    const team = await prisma.team.findUnique({
      where: { id: teamId },
      include: { players: { include: { position: true }, orderBy: { createdAt: "asc" } } },
    });
    if (!team) throw new ApiError("Team not found", 404);

    const pdf = await generateSimpleTablePdf({
      title: `${team.name} — Roster`,
      subtitle: `${team.race} · Treasury: ${team.treasuryBalance.toLocaleString()} gp`,
      columns: [
        { header: "Name", width: 130 },
        { header: "Position", width: 110 },
        { header: "MA", width: 25 },
        { header: "ST", width: 25 },
        { header: "AG", width: 30 },
        { header: "PA", width: 30 },
        { header: "AV", width: 30 },
        { header: "SPP", width: 35 },
        { header: "Status", width: 90 },
      ],
      rows: team.players.map((p) => [
        p.name,
        p.position.name,
        String(p.maCurrent),
        String(p.stCurrent),
        `${p.agCurrent}+`,
        p.paCurrent ? `${p.paCurrent}+` : "-",
        `${p.avCurrent}+`,
        String(sppBalance(p.sppEarned, p.sppExpended)),
        p.status,
      ]),
    });

    return new Response(new Blob([new Uint8Array(pdf)]), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${team.name.replace(/[^a-z0-9]+/gi, "-")}-roster.pdf"`,
      },
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
