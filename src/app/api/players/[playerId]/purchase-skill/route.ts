import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser, canManageTeam } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { toErrorResponse, ApiError } from "@/lib/api";
import { validateSkillPurchase } from "@/lib/business/progression";
import { sppBalance } from "@/lib/business/spp";
import { SKILL_PURCHASE_COST_SPP } from "@/lib/business/constants";
import type { PositionAccess } from "@/generated/prisma/enums";

const schema = z.object({ skillId: z.string().min(1) });

const CATEGORY_ACCESS_FIELD = {
  GENERAL: "accessGeneral",
  AGILITY: "accessAgility",
  STRENGTH: "accessStrength",
  PASSING: "accessPassing",
  DEVIOUS: "accessDevious",
  MUTATION: "accessMutation",
} as const;

export async function POST(
  request: Request,
  { params }: { params: Promise<{ playerId: string }> },
) {
  try {
    const session = await requireUser();
    const { playerId } = await params;
    const { skillId } = schema.parse(await request.json());

    const player = await prisma.player.findUnique({
      where: { id: playerId },
      include: { position: true, skills: true },
    });
    if (!player) throw new ApiError("Player not found", 404);
    if (!(await canManageTeam(session, player.teamId))) {
      throw new ApiError("Not authorized to manage this player", 403);
    }

    const skill = await prisma.skill.findUnique({ where: { id: skillId } });
    if (!skill) throw new ApiError("Skill not found", 404);
    if (skill.category === "TRAITS") {
      throw new ApiError("Traits cannot be purchased with SPP; they are innate-only", 400);
    }

    const accessField = CATEGORY_ACCESS_FIELD[skill.category];
    const categoryAccess = (
      player.position as unknown as Record<string, PositionAccess>
    )[accessField];

    const validation = validateSkillPurchase({
      categoryAccess,
      sppBalance: sppBalance(player.sppEarned, player.sppExpended),
      alreadyKnownSkillIds: player.skills.map((s) => s.skillId),
      skillId,
    });
    if (!validation.valid) {
      throw new ApiError(validation.errors.join("; "), 400);
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.playerSkill.create({
        data: { playerId, skillId, source: "PURCHASED" },
      });
      await tx.playerImprovement.create({
        data: {
          playerId,
          type: "SKILL",
          skillId,
          cost: SKILL_PURCHASE_COST_SPP,
        },
      });
      const result = await tx.player.update({
        where: { id: playerId },
        data: { sppExpended: player.sppExpended + SKILL_PURCHASE_COST_SPP },
      });
      await writeAuditLog(tx, {
        userId: session.sub,
        entityType: "Player",
        entityId: playerId,
        action: "UPDATE",
        oldValue: player,
        newValue: result,
        reason: `Purchased skill: ${skill.name} (${SKILL_PURCHASE_COST_SPP} SPP)`,
      });
      return result;
    });

    return NextResponse.json({ player: updated });
  } catch (error) {
    return toErrorResponse(error);
  }
}
