import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { toErrorResponse } from "@/lib/api";

export async function GET(request: Request) {
  try {
    await requireUser();
    const { searchParams } = new URL(request.url);
    const raceTeamName = searchParams.get("raceTeamName");
    const positions = await prisma.position.findMany({
      where: raceTeamName ? { raceTeamName } : undefined,
      orderBy: [{ raceTeamName: "asc" }, { cost: "asc" }],
    });
    return NextResponse.json({ positions });
  } catch (error) {
    return toErrorResponse(error);
  }
}
