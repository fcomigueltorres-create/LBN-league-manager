import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser, canManageTeam } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { toErrorResponse, ApiError } from "@/lib/api";
import { validateStatIncrease, applyStatIncrease } from "@/lib/business/progression";
import { sppBalance } from "@/lib/business/spp";
import { STAT_INCREASE_COST_SPP } from "@/lib/business/constants";
import type { CoreStat } from "@/lib/business/constants";

const schema = z.object({ stat: z.enum(["MA", "ST", "AG", "PA", "AV"]) });

const CURRENT_FIELD: Record<CoreStat, "maCurrent" | "stCurrent" | "agCurrent" | "paCurrent" | "avCurrent"> = {
  MA: "maCurrent",
  ST: "stCurrent",
  AG: "agCurrent",
  PA: "paCurrent",
  AV: "avCurrent",
};

export async function POST(
  request: Request,
  { params }: { params: Promise<{ playerId: string }> },
) {
  try {
    const session = await requireUser();
    const { playerId } = await params;
    const { stat } = schema.parse(await request.json());

    const player = await prisma.player.findUnique({ where: { id: playerId } });
    if (!player) throw new ApiError("Player not found", 404);
    if (!(await canManageTeam(session, player.teamId))) {
      throw new ApiError("Not authorized to manage this player", 403);
    }

    const field = CURRENT_FIELD[stat];
    const currentValue = player[field];

    const validation = validateStatIncrease({
      stat,
      currentValue,
      sppBalance: sppBalance(player.sppEarned, player.sppExpended),
    });
    if (!validation.valid) {
      throw new ApiError(validation.errors.join("; "), 400);
    }

    const newValue = applyStatIncrease(stat, currentValue!);

    const updated = await prisma.$transaction(async (tx) => {
      await tx.playerImprovement.create({
        data: { playerId, type: "STAT", stat, cost: STAT_INCREASE_COST_SPP },
      });
      const result = await tx.player.update({
        where: { id: playerId },
        data: {
          [field]: newValue,
          sppExpended: player.sppExpended + STAT_INCREASE_COST_SPP,
        },
      });
      await writeAuditLog(tx, {
        userId: session.sub,
        entityType: "Player",
        entityId: playerId,
        action: "UPDATE",
        oldValue: player,
        newValue: result,
        reason: `Purchased stat increase: ${stat} (${STAT_INCREASE_COST_SPP} SPP)`,
      });
      return result;
    });

    return NextResponse.json({ player: updated });
  } catch (error) {
    return toErrorResponse(error);
  }
}
