import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser, canManageTeam } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { toErrorResponse, ApiError } from "@/lib/api";
import { applyTreasuryTransaction } from "@/lib/business/treasury";
import { MAX_ROSTER_SIZE } from "@/lib/business/constants";

const purchasePlayerSchema = z.object({
  positionId: z.string().min(1),
  name: z.string().min(1).max(100),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ teamId: string }> },
) {
  try {
    const session = await requireUser();
    const { teamId } = await params;
    if (!(await canManageTeam(session, teamId))) {
      throw new ApiError("Not authorized to manage this team's roster", 403);
    }
    const data = purchasePlayerSchema.parse(await request.json());

    const player = await prisma.$transaction(async (tx) => {
      const team = await tx.team.findUnique({ where: { id: teamId } });
      if (!team) throw new ApiError("Team not found", 404);

      const position = await tx.position.findUnique({ where: { id: data.positionId } });
      if (!position) throw new ApiError("Position not found", 404);
      if (position.raceTeamName !== team.race) {
        throw new ApiError(
          `Position "${position.name}" is not available to ${team.race} teams`,
          400,
        );
      }

      const rosterCount = await tx.player.count({
        where: { teamId, status: { not: "DEAD" } },
      });
      if (rosterCount >= MAX_ROSTER_SIZE) {
        throw new ApiError(`Roster is already at the maximum of ${MAX_ROSTER_SIZE} players`, 400);
      }
      if (position.maxQty !== null) {
        const positionCount = await tx.player.count({
          where: { teamId, positionId: position.id, status: { not: "DEAD" } },
        });
        if (positionCount >= position.maxQty) {
          throw new ApiError(
            `Maximum of ${position.maxQty} ${position.name} already on roster`,
            400,
          );
        }
      }

      const treasury = applyTreasuryTransaction(team.treasuryBalance, -position.cost);
      if (!treasury.valid) {
        throw new ApiError(treasury.errors.join("; "), 400);
      }

      const created = await tx.player.create({
        data: {
          teamId,
          positionId: position.id,
          name: data.name,
          maCurrent: position.ma,
          stCurrent: position.st,
          agCurrent: position.ag,
          paCurrent: position.pa,
          avCurrent: position.av,
        },
      });

      for (const skillName of position.innateSkills) {
        const skill = await tx.skill.findUnique({ where: { name: skillName } });
        if (!skill) continue;
        await tx.playerSkill.create({
          data: { playerId: created.id, skillId: skill.id, source: "INNATE" },
        });
      }

      await tx.team.update({
        where: { id: teamId },
        data: { treasuryBalance: treasury.newBalance },
      });
      await tx.treasuryTransaction.create({
        data: {
          teamId,
          type: "PLAYER",
          amount: -position.cost,
          description: `Hired ${data.name} (${position.name})`,
        },
      });

      await writeAuditLog(tx, {
        userId: session.sub,
        entityType: "Player",
        entityId: created.id,
        action: "CREATE",
        newValue: created,
        reason: `Hired for ${position.cost} gold`,
      });

      return created;
    });

    return NextResponse.json({ player }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
