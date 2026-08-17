import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { toErrorResponse } from "@/lib/api";

export async function GET() {
  try {
    await requireUser();
    const inducements = await prisma.inducement.findMany({ orderBy: { name: "asc" } });
    return NextResponse.json({ inducements });
  } catch (error) {
    return toErrorResponse(error);
  }
}
