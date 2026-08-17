import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { toErrorResponse, ApiError } from "@/lib/api";
import { getLeagueStandingsData } from "@/lib/services/leagueStandings";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ leagueId: string }> },
) {
  try {
    await requireUser();
    const { leagueId } = await params;
    const data = await getLeagueStandingsData(leagueId);
    if (!data) throw new ApiError("League not found", 404);
    return NextResponse.json(data);
  } catch (error) {
    return toErrorResponse(error);
  }
}
