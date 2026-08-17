import "server-only";
import { prisma } from "@/lib/prisma";
import { getSession, type SessionPayload } from "@/lib/session";
import type { Role } from "@/generated/prisma/client";

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.status = status;
  }
}

/** Throws if not authenticated. Use in route handlers / server actions. */
export async function requireUser(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) throw new AuthError("Not authenticated", 401);
  return session;
}

/** Throws if not authenticated or role is not one of `roles`. */
export async function requireRole(
  ...roles: Role[]
): Promise<SessionPayload> {
  const session = await requireUser();
  if (!roles.includes(session.role)) {
    throw new AuthError("Insufficient permissions", 403);
  }
  return session;
}

export function isAdmin(session: SessionPayload): boolean {
  return session.role === "ADMIN";
}

/** Manager of the team, or global admin. */
export async function canManageTeam(
  session: SessionPayload,
  teamId: string,
): Promise<boolean> {
  if (isAdmin(session)) return true;
  const team = await prisma.team.findUnique({
    where: { id: teamId },
    select: { managerId: true },
  });
  return team?.managerId === session.sub;
}

/** Manager or assistant coach of the team (can submit match reports), or admin. */
export async function canActForTeam(
  session: SessionPayload,
  teamId: string,
): Promise<boolean> {
  if (await canManageTeam(session, teamId)) return true;
  if (session.role !== "ASSISTANT_COACH") return false;
  const link = await prisma.teamAssistantCoach.findUnique({
    where: { teamId_userId: { teamId, userId: session.sub } },
  });
  return link !== null;
}

/** Read-only access to view team detail is open to any authenticated user
 * per spec (managers/spectators can view other rosters read-only). */
export async function canViewTeam(): Promise<boolean> {
  return true;
}
