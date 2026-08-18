import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser, requireRole, canActForTeam } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { toErrorResponse, ApiError } from "@/lib/api";
import { getRaceSpecialRules } from "@/lib/raceLookup";
import {
  computeMatchReportEffects,
  type MatchPlayerAction,
  type TeamTreasuryChange,
} from "@/lib/business/matchReport";
import {
  resolveInjuryRoll,
  resolveLastingInjuryStat,
  applyStatReduction,
  applyNigglingModifier,
  type ReducibleStat,
} from "@/lib/business/injury";
import { validateInducementSelections } from "@/lib/business/inducements";
import type { ActionType } from "@/generated/prisma/enums";

const STAT_FIELD: Record<ReducibleStat, "avCurrent" | "maCurrent" | "paCurrent" | "agCurrent" | "stCurrent"> = {
  AV: "avCurrent",
  MA: "maCurrent",
  PA: "paCurrent",
  AG: "agCurrent",
  ST: "stCurrent",
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ matchId: string }> },
) {
  try {
    await requireUser();
    const { matchId } = await params;
    const report = await prisma.matchReport.findUnique({
      where: { matchId },
      include: {
        submittedBy: { select: { id: true, name: true, email: true } },
        playerActions: { include: { player: { select: { id: true, name: true } }, team: { select: { id: true, name: true } } } },
        sppAwards: { include: { player: { select: { id: true, name: true } } } },
        match: {
          include: {
            homeTeam: { select: { id: true, name: true } },
            awayTeam: { select: { id: true, name: true } },
          },
        },
      },
    });
    if (!report) throw new ApiError("No report submitted for this match yet", 404);

    const [injuries, treasuryTransactions, inducementUsages] = await Promise.all([
      prisma.injury.findMany({ where: { matchId: report.matchId }, include: { player: { select: { id: true, name: true } } } }),
      prisma.treasuryTransaction.findMany({ where: { matchId: report.matchId } }),
      prisma.inducementUsage.findMany({ where: { matchId: report.matchId }, include: { inducement: true } }),
    ]);

    return NextResponse.json({ report, injuries, treasuryTransactions, inducementUsages });
  } catch (error) {
    return toErrorResponse(error);
  }
}

const playerActionSchema = z.object({
  playerId: z.string().min(1),
  teamId: z.string().min(1),
  action: z.enum(["TOUCHDOWN", "INTERCEPTION", "CASUALTY", "BHE"]),
  count: z.number().int().positive(),
});

const injurySchema = z.object({
  playerId: z.string().min(1),
  teamId: z.string().min(1),
  d16Roll: z.number().int().min(1).max(16),
  lastingInjuryD6: z.number().int().min(1).max(6).optional(),
});

const inducementSelectionSchema = z.object({
  teamId: z.string().min(1),
  inducementId: z.string().min(1),
  qty: z.number().int().positive(),
});

const submitReportSchema = z.object({
  homeScore: z.number().int().min(0),
  awayScore: z.number().int().min(0),
  playerActions: z.array(playerActionSchema).default([]),
  injuries: z.array(injurySchema).default([]),
  inducements: z.array(inducementSelectionSchema).default([]),
  starPlayerNominee: z
    .object({ teamId: z.string(), playerId: z.string() })
    .optional(),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ matchId: string }> },
) {
  try {
    const session = await requireUser();
    const { matchId } = await params;
    const data = submitReportSchema.parse(await request.json());

    const report = await prisma.$transaction(async (tx) => {
      const match = await tx.match.findUnique({
        where: { id: matchId },
        include: { league: true, homeTeam: true, awayTeam: true },
      });
      if (!match) throw new ApiError("Match not found", 404);
      if (match.status === "COMPLETED") {
        throw new ApiError("This match already has a report. Use rollback to redo it.", 400);
      }

      const canReportHome = await canActForTeam(session, match.homeTeamId);
      const canReportAway = await canActForTeam(session, match.awayTeamId);
      if (!canReportHome && !canReportAway) {
        throw new ApiError("Not authorized to submit a report for this match", 403);
      }

      const [homeSpecialRules, awaySpecialRules] = await Promise.all([
        getRaceSpecialRules(tx, match.homeTeam.race),
        getRaceSpecialRules(tx, match.awayTeam.race),
      ]);

      // --- Inducements ---------------------------------------------------
      const leagueInducementSettings = await tx.leagueInducement.findMany({
        where: { leagueId: match.leagueId },
      });
      const inducementCatalog = await tx.inducement.findMany();
      const extraTreasuryChanges: TeamTreasuryChange[] = [];
      const inducementUsageRows: { teamId: string; inducementId: string; qty: number; totalCost: number }[] = [];

      for (const teamId of [match.homeTeamId, match.awayTeamId]) {
        const team = teamId === match.homeTeamId ? match.homeTeam : match.awayTeam;
        const selections = data.inducements.filter((i) => i.teamId === teamId);
        if (selections.length === 0) continue;
        const specialRules = teamId === match.homeTeamId ? homeSpecialRules : awaySpecialRules;
        const validation = validateInducementSelections({
          selections,
          catalog: inducementCatalog.map((c) => ({
            id: c.id,
            name: c.name,
            costPerUnit: c.costPerUnit,
            maxQty: c.maxQty,
            teamRestriction: c.teamRestriction,
          })),
          leagueLimits: leagueInducementSettings.map((s) => ({
            inducementId: s.inducementId,
            qtyLimit: s.qtyLimit,
          })),
          teamTags: [team.race, ...specialRules],
          treasuryBalance: team.treasuryBalance,
        });
        if (!validation.valid) {
          throw new ApiError(`${team.name}: ${validation.errors.join("; ")}`, 400);
        }
        if (validation.totalCost > 0) {
          extraTreasuryChanges.push({
            teamId,
            type: "INDUCEMENT",
            amount: -validation.totalCost,
            description: `Inducements: ${selections.map((s) => `${s.inducementId} x${s.qty}`).join(", ")}`,
          });
        }
        for (const s of selections) {
          const entry = inducementCatalog.find((c) => c.id === s.inducementId)!;
          inducementUsageRows.push({
            teamId,
            inducementId: s.inducementId,
            qty: s.qty,
            totalCost: entry.costPerUnit * s.qty,
          });
        }
      }

      // --- Core computation ------------------------------------------------
      const playerActions: MatchPlayerAction[] = data.playerActions.map((a) => ({
        ...a,
        action: a.action as ActionType,
      }));

      const effects = computeMatchReportEffects({
        homeTeamId: match.homeTeamId,
        awayTeamId: match.awayTeamId,
        homeScore: data.homeScore,
        awayScore: data.awayScore,
        homeTeamSpecialRules: homeSpecialRules,
        awayTeamSpecialRules: awaySpecialRules,
        playerActions,
        scoring: {
          win: match.league.scoringWin,
          draw: match.league.scoringDraw,
          loss: match.league.scoringLoss,
        },
        extraTreasuryChanges,
      });

      // --- Persist match + report -----------------------------------------
      const updatedMatch = await tx.match.update({
        where: { id: matchId },
        data: {
          status: "COMPLETED",
          homeScore: data.homeScore,
          awayScore: data.awayScore,
          homeResult: effects.homeResult,
          awayResult: effects.awayResult,
          starPlayerNomineeTeamId: data.starPlayerNominee?.teamId,
          starPlayerNomineePlayerId: data.starPlayerNominee?.playerId,
        },
      });

      const createdReport = await tx.matchReport.create({
        data: {
          matchId,
          submittedById: session.sub,
          status: "LIVE",
          playerActions: {
            create: data.playerActions.map((a) => ({
              playerId: a.playerId,
              teamId: a.teamId,
              action: a.action as ActionType,
              count: a.count,
            })),
          },
          sppAwards: {
            create: effects.sppAwards.map((a) => ({
              playerId: a.playerId,
              amount: a.amount,
              reason: a.action,
            })),
          },
        },
      });

      for (const usage of inducementUsageRows) {
        await tx.inducementUsage.create({ data: { matchId, ...usage } });
      }

      // --- Treasury ---------------------------------------------------------
      for (const teamId of [match.homeTeamId, match.awayTeamId]) {
        const teamDelta = effects.treasuryChanges
          .filter((c) => c.teamId === teamId)
          .reduce((sum, c) => sum + c.amount, 0);
        const before = teamId === match.homeTeamId ? match.homeTeam : match.awayTeam;
        await tx.team.update({
          where: { id: teamId },
          data: {
            treasuryBalance: before.treasuryBalance + teamDelta,
            wins: { increment: effects.teamUpdates.find((u) => u.teamId === teamId)!.winsDelta },
            draws: { increment: effects.teamUpdates.find((u) => u.teamId === teamId)!.drawsDelta },
            losses: { increment: effects.teamUpdates.find((u) => u.teamId === teamId)!.lossesDelta },
            points: { increment: effects.teamUpdates.find((u) => u.teamId === teamId)!.pointsDelta },
          },
        });
      }
      for (const change of effects.treasuryChanges) {
        await tx.treasuryTransaction.create({
          data: { teamId: change.teamId, type: change.type, amount: change.amount, description: change.description, matchId },
        });
      }

      // --- Players: SPP, counters, games played -----------------------------
      const participantIds = new Set(data.playerActions.map((a) => a.playerId));
      for (const playerId of participantIds) {
        const player = await tx.player.findUnique({ where: { id: playerId } });
        if (!player) continue;
        const earned = effects.sppAwards
          .filter((a) => a.playerId === playerId)
          .reduce((sum, a) => sum + a.amount, 0);
        const tdCount = data.playerActions
          .filter((a) => a.playerId === playerId && a.action === "TOUCHDOWN")
          .reduce((sum, a) => sum + a.count, 0);
        const casCount = data.playerActions
          .filter((a) => a.playerId === playerId && a.action === "CASUALTY")
          .reduce((sum, a) => sum + a.count, 0);
        const intCount = data.playerActions
          .filter((a) => a.playerId === playerId && a.action === "INTERCEPTION")
          .reduce((sum, a) => sum + a.count, 0);

        await tx.player.update({
          where: { id: playerId },
          data: {
            sppEarned: player.sppEarned + earned,
            touchdowns: player.touchdowns + tdCount,
            casualtiesCaused: player.casualtiesCaused + casCount,
            interceptions: player.interceptions + intCount,
            gamesPlayed: player.gamesPlayed + 1,
          },
        });

        if (tdCount > 0) {
          await tx.careerEvent.create({
            data: { playerId, matchId, action: "TOUCHDOWN", description: `${tdCount} touchdown(s)` },
          });
        }
        if (casCount > 0) {
          await tx.careerEvent.create({
            data: { playerId, matchId, action: "CASUALTY", description: `${casCount} casualt(y/ies) caused` },
          });
        }
      }

      // --- Injuries -----------------------------------------------------------
      for (const inj of data.injuries) {
        const player = await tx.player.findUnique({ where: { id: inj.playerId } });
        if (!player) continue;
        const modifiedRoll = applyNigglingModifier(inj.d16Roll, player.nigglingInjuries);
        const resolution = resolveInjuryRoll(modifiedRoll);

        let permanentEffectStat: string | null = null;
        const statUpdates: Record<string, number> = {};
        if (resolution.requiresStatReductionRoll && inj.lastingInjuryD6) {
          const stat = resolveLastingInjuryStat(inj.lastingInjuryD6);
          const field = STAT_FIELD[stat];
          const current = player[field];
          if (current !== null) {
            statUpdates[field] = applyStatReduction(stat, current);
            permanentEffectStat = stat;
          }
        }

        await tx.injury.create({
          data: {
            playerId: inj.playerId,
            matchId,
            d16Roll: inj.d16Roll,
            outcome: resolution.outcome,
            permanentEffectStat,
          },
        });

        const newStatus = resolution.permanentlyRemoved
          ? "DEAD"
          : permanentEffectStat
            ? "PERMANENT_INJURY"
            : resolution.missesNextGame
              ? "MISSING_NEXT_GAME"
              : "ACTIVE";

        await tx.player.update({
          where: { id: inj.playerId },
          data: {
            ...statUpdates,
            status: newStatus,
            missingGamesRemaining: resolution.missesNextGame ? player.missingGamesRemaining + 1 : player.missingGamesRemaining,
            nigglingInjuries: resolution.gainsNiggling ? player.nigglingInjuries + 1 : player.nigglingInjuries,
          },
        });

        await tx.careerEvent.create({
          data: { playerId: inj.playerId, matchId, action: "INJURY", description: resolution.name },
        });
      }

      await writeAuditLog(tx, {
        userId: session.sub,
        entityType: "MatchReport",
        entityId: createdReport.id,
        action: "CREATE",
        newValue: { matchId, homeScore: data.homeScore, awayScore: data.awayScore },
      });
      await writeAuditLog(tx, {
        userId: session.sub,
        entityType: "Match",
        entityId: matchId,
        action: "UPDATE",
        oldValue: { status: match.status },
        newValue: updatedMatch,
      });

      return createdReport;
    });

    return NextResponse.json({ report }, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}

const rollbackSchema = z.object({
  action: z.literal("ROLLBACK"),
  reason: z.string().min(1).max(500),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ matchId: string }> },
) {
  try {
    const session = await requireRole("ADMIN");
    const { matchId } = await params;
    const { reason } = rollbackSchema.parse(await request.json());

    await prisma.$transaction(async (tx) => {
      const match = await tx.match.findUnique({ where: { id: matchId } });
      if (!match) throw new ApiError("Match not found", 404);
      const report = await tx.matchReport.findUnique({
        where: { matchId },
        include: { sppAwards: true, playerActions: true },
      });
      if (!report) throw new ApiError("No report to roll back", 404);

      const [treasuryTransactions, injuries] = await Promise.all([
        tx.treasuryTransaction.findMany({ where: { matchId } }),
        tx.injury.findMany({ where: { matchId } }),
      ]);

      // Reverse treasury.
      const deltaByTeam = new Map<string, number>();
      for (const t of treasuryTransactions) {
        deltaByTeam.set(t.teamId, (deltaByTeam.get(t.teamId) ?? 0) + t.amount);
      }
      for (const [teamId, delta] of deltaByTeam) {
        await tx.team.update({ where: { id: teamId }, data: { treasuryBalance: { decrement: delta } } });
      }

      // Reverse W/D/L/points using the recorded result.
      for (const [teamId, result] of [
        [match.homeTeamId, match.homeResult],
        [match.awayTeamId, match.awayResult],
      ] as const) {
        if (!result) continue;
        await tx.team.update({
          where: { id: teamId },
          data: {
            wins: { decrement: result === "WIN" ? 1 : 0 },
            draws: { decrement: result === "DRAW" ? 1 : 0 },
            losses: { decrement: result === "LOSS" ? 1 : 0 },
          },
        });
      }

      // Reverse SPP + counters + games played.
      const participantIds = new Set(report.playerActions.map((a) => a.playerId));
      for (const playerId of participantIds) {
        const player = await tx.player.findUnique({ where: { id: playerId } });
        if (!player) continue;
        const earned = report.sppAwards
          .filter((a) => a.playerId === playerId)
          .reduce((sum, a) => sum + a.amount, 0);
        const tdCount = report.playerActions
          .filter((a) => a.playerId === playerId && a.action === "TOUCHDOWN")
          .reduce((sum, a) => sum + a.count, 0);
        const casCount = report.playerActions
          .filter((a) => a.playerId === playerId && a.action === "CASUALTY")
          .reduce((sum, a) => sum + a.count, 0);
        const intCount = report.playerActions
          .filter((a) => a.playerId === playerId && a.action === "INTERCEPTION")
          .reduce((sum, a) => sum + a.count, 0);
        await tx.player.update({
          where: { id: playerId },
          data: {
            sppEarned: Math.max(0, player.sppEarned - earned),
            touchdowns: Math.max(0, player.touchdowns - tdCount),
            casualtiesCaused: Math.max(0, player.casualtiesCaused - casCount),
            interceptions: Math.max(0, player.interceptions - intCount),
            gamesPlayed: Math.max(0, player.gamesPlayed - 1),
          },
        });
      }

      // Reverse injuries.
      for (const inj of injuries) {
        const player = await tx.player.findUnique({ where: { id: inj.playerId } });
        if (!player) continue;
        const statUpdates: Record<string, number> = {};
        if (inj.permanentEffectStat) {
          const stat = inj.permanentEffectStat as ReducibleStat;
          const field = STAT_FIELD[stat];
          const current = player[field];
          if (current !== null) {
            // Inverse of applyStatReduction.
            statUpdates[field] =
              stat === "AG" || stat === "PA" ? current - 1 : current + 1;
          }
        }
        await tx.player.update({
          where: { id: inj.playerId },
          data: {
            ...statUpdates,
            status: "ACTIVE",
            nigglingInjuries:
              inj.outcome === "SERIOUS_INJURY"
                ? Math.max(0, player.nigglingInjuries - 1)
                : player.nigglingInjuries,
          },
        });
      }
      await tx.injury.deleteMany({ where: { matchId } });
      await tx.careerEvent.deleteMany({ where: { matchId } });
      await tx.inducementUsage.deleteMany({ where: { matchId } });
      await tx.treasuryTransaction.deleteMany({ where: { matchId } });

      await tx.match.update({
        where: { id: matchId },
        data: {
          status: "SCHEDULED",
          homeScore: null,
          awayScore: null,
          homeResult: null,
          awayResult: null,
          starPlayerNomineeTeamId: null,
          starPlayerNomineePlayerId: null,
        },
      });

      await writeAuditLog(tx, {
        userId: session.sub,
        entityType: "MatchReport",
        entityId: report.id,
        action: "ROLLBACK",
        oldValue: { matchId, homeScore: match.homeScore, awayScore: match.awayScore },
        reason,
      });

      await tx.matchReport.delete({ where: { matchId } });
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
