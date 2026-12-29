import { createHash, randomBytes } from "crypto";
import { cookies } from "next/headers";
import { TenantRole, TenantStatus } from "@prisma/client";
import { db } from "@/lib/db";

export const SESSION_COOKIE_NAME = "opscenter_session";
const SESSION_TTL_DAYS = 7;

export interface AuthContext {
  sessionId: string;
  userId: string;
  email: string;
  name: string;
  tenantId: string;
  tenantName: string;
  tenantSlug: string;
  tenantStatus: TenantStatus;
  role: TenantRole;
}

export function hashSessionToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

/**
 * Creates a new server-side session and returns the opaque raw token for the cookie.
 */
export async function createSession(
  userId: string,
  tenantId: string
): Promise<{ rawToken: string; expiresAt: Date }> {
  const rawToken = randomBytes(32).toString("hex");
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);

  await db.session.create({
    data: {
      tokenHash,
      userId,
      tenantId,
      expiresAt,
    },
  });

  return { rawToken, expiresAt };
}

export async function setSessionCookie(rawToken: string, expiresAt: Date) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

/**
 * Resolves the authenticated user and active tenant solely from the server-side session
 * and TenantMembership. Never trusts client-supplied tenant identifiers.
 */
export async function getAuthContext(): Promise<AuthContext | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  return resolveSessionByToken(rawToken);
}

export async function resolveSessionByToken(
  rawToken: string
): Promise<AuthContext | null> {
  const tokenHash = hashSessionToken(rawToken);

  const session = await db.session.findUnique({
    where: { tokenHash },
    include: {
      user: true,
      tenant: true,
    },
  });

  if (!session) return null;
  if (session.expiresAt <= new Date()) {
    await db.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }
  if (!session.user.isActive || session.tenant.status === "SUSPENDED") {
    return null;
  }

  // Resolve membership inside tenant-scoped transaction
  const membership = await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${session.tenantId}, true)`;
    return tx.tenantMembership.findFirst({
      where: {
        userId: session.userId,
        tenantId: session.tenantId,
        isActive: true,
      },
    });
  });

  if (!membership) return null;

  return {
    sessionId: session.id,
    userId: session.user.id,
    email: session.user.email,
    name: session.user.name,
    tenantId: session.tenant.id,
    tenantName: session.tenant.displayName || session.tenant.name,
    tenantSlug: session.tenant.slug,
    tenantStatus: session.tenant.status,
    role: membership.role,
  };
}

export async function destroySessionByToken(rawToken: string): Promise<void> {
  const tokenHash = hashSessionToken(rawToken);
  await db.session.deleteMany({ where: { tokenHash } });
}
