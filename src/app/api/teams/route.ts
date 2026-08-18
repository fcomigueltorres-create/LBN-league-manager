import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser, isAdmin } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { toErrorResponse, ApiError } from "@/lib/api";

export async function GET(request: Request) {
  try {
    await requireUser();
    const { searchParams } = new URL(request.url);
    const leagueId = searchParams.get("leagueId") ?? undefined;
    const managerId = searchParams.get("managerId") ?? undefined;
    const teams = await prisma.team.findMany({
      where: { leagueId, managerId },
      include: { manager: { select: { id: true, name: true, email: true } } },
      orderBy: { name: "asc" },
    });
    return NextResponse.json({ teams });
  } catch (error) {
    return toErrorResponse(error);
  }
}

const createTeamSchema = z.object({
  leagueId: z.string().min(1),
  name: z.string().min(1).max(200),
  race: z.string().min(1),
  variant: z.string().optional(),
  managerId: z.string().optional(),
});

export async function POST(request: Request) {
  try {
    const session = await requireUser();
    if (session.role !== "MANAGER" && !isAdmin(session)) {
      throw new ApiError("Only managers or admins can create teams", 403);
    }
    const data = createTeamSchema.parse(await request.json());
    const managerId = isAdmin(session) && data.managerId ? data.managerId : session.sub;

    const league = await prisma.league.findUnique({ where: { id: data.leagueId } });
    if (!league) throw new ApiError("League not found", 404);
    if (
      league.racesAvailable.length > 0 &&
      !league.racesAvailable.includes(data.race)
    ) {
      throw new ApiError(
        `Race "${data.race}" is not available in this league`,
        400,
      );
    }

    const team = await prisma.$transaction(async (tx) => {
      const created = await tx.team.create({
        data: {
          leagueId: data.leagueId,
          managerId,
          name: data.name,
          race: data.race,
          variant: data.variant,
          treasuryBalance: league.teamBudget,
        },
      });
      await writeAuditLog(tx, {
        userId: session.sub,
        entityType: "Team",
        entityId: created.id,
        action: "CREATE",
        newValue: created,
      });
      return created;
    });

    return NextResponse.json({ team }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
