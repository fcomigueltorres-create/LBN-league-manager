import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser, canManageTeam } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { toErrorResponse, ApiError } from "@/lib/api";
import { applyTreasuryTransaction } from "@/lib/business/treasury";
import {
  APOTHECARY_COST,
  ASSISTANT_COACH_COST,
  DEFAULT_REROLL_COST,
  MAX_REROLLS,
} from "@/lib/business/constants";

const purchaseSchema = z.object({
  item: z.enum(["REROLL", "APOTHECARY", "ASSISTANT_COACH"]),
  qty: z.number().int().positive().default(1),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ teamId: string }> },
) {
  try {
    const session = await requireUser();
    const { teamId } = await params;
    if (!(await canManageTeam(session, teamId))) {
      throw new ApiError("Not authorized to manage this team", 403);
    }
    const { item, qty } = purchaseSchema.parse(await request.json());

    const team = await prisma.$transaction(async (tx) => {
      const before = await tx.team.findUnique({ where: { id: teamId } });
      if (!before) throw new ApiError("Team not found", 404);

      let cost = 0;
      const update: Record<string, unknown> = {};
      let description = "";

      if (item === "REROLL") {
        if (before.rerolls + qty > MAX_REROLLS) {
          throw new ApiError(`Rerolls cannot exceed ${MAX_REROLLS} per league rules`, 400);
        }
        const race = await tx.race.findUnique({ where: { name: before.race } });
        const rerollCost = race?.rerollCost ?? DEFAULT_REROLL_COST;
        cost = rerollCost * qty;
        update.rerolls = before.rerolls + qty;
        description = `Purchased ${qty} reroll(s) @ ${rerollCost}`;
      } else if (item === "APOTHECARY") {
        if (before.hasApothecary) {
          throw new ApiError("Team already has an Apothecary", 400);
        }
        cost = APOTHECARY_COST;
        update.hasApothecary = true;
        description = "Purchased Apothecary";
      } else {
        cost = ASSISTANT_COACH_COST * qty;
        update.assistantCoaches = before.assistantCoaches + qty;
        description = `Purchased ${qty} Assistant Coach(es)`;
      }

      const treasury = applyTreasuryTransaction(before.treasuryBalance, -cost);
      if (!treasury.valid) throw new ApiError(treasury.errors.join("; "), 400);
      update.treasuryBalance = treasury.newBalance;

      const updated = await tx.team.update({ where: { id: teamId }, data: update });

      await tx.treasuryTransaction.create({
        data: { teamId, type: "STAFF", amount: -cost, description },
      });

      await writeAuditLog(tx, {
        userId: session.sub,
        entityType: "Team",
        entityId: teamId,
        action: "UPDATE",
        oldValue: before,
        newValue: updated,
        reason: description,
      });

      return updated;
    });

    return NextResponse.json({ team });
  } catch (error) {
    return toErrorResponse(error);
  }
}
