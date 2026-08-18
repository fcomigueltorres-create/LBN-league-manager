import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { toErrorResponse } from "@/lib/api";

export async function GET() {
  try {
    await requireUser();
    const races = await prisma.race.findMany({ orderBy: { name: "asc" } });
    const teamNames = await prisma.position.findMany({
      distinct: ["raceTeamName"],
      select: { raceTeamName: true },
      orderBy: { raceTeamName: "asc" },
    });
    return NextResponse.json({
      races,
      rosterTeamNames: teamNames.map((t) => t.raceTeamName),
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
