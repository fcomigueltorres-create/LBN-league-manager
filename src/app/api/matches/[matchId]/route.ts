import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { toErrorResponse, ApiError } from "@/lib/api";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ matchId: string }> },
) {
  try {
    await requireUser();
    const { matchId } = await params;
    const match = await prisma.match.findUnique({
      where: { id: matchId },
      include: {
        league: true,
        homeTeam: { select: { id: true, name: true, race: true, managerId: true } },
        awayTeam: { select: { id: true, name: true, race: true, managerId: true } },
        matchReport: true,
      },
    });
    if (!match) throw new ApiError("Match not found", 404);
    return NextResponse.json({ match });
  } catch (error) {
    return toErrorResponse(error);
  }
}
