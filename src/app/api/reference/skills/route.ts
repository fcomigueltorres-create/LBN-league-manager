import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { toErrorResponse } from "@/lib/api";

export async function GET() {
  try {
    await requireUser();
    const skills = await prisma.skill.findMany({ orderBy: [{ category: "asc" }, { name: "asc" }] });
    return NextResponse.json({ skills });
  } catch (error) {
    return toErrorResponse(error);
  }
}
