import { randomBytes, randomUUID } from "crypto";
import { db } from "@/lib/db";
import { recordAuditLog } from "@/modules/audit/audit.service";
import { buildTenantSlug } from "@/modules/tenants/context";
import { hashPassword, verifyPassword } from "./password";
import { createSession } from "./session";
import type { RegisterWorkspaceInput, SignInInput } from "./schemas";

export class AuthError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number = 400,
    public readonly code: string = "AUTH_ERROR"
  ) {
    super(message);
    this.name = "AuthError";
  }
}

/**
 * Creates a new isolated tenant workspace and its initial OWNER user in one transaction.
 */
export async function registerWorkspaceAndOwner(input: RegisterWorkspaceInput) {
  const existingUser = await db.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });

  if (existingUser) {
    throw new AuthError("An account with this email already exists", 409, "EMAIL_EXISTS");
  }

  const passwordHash = await hashPassword(input.password);
  const tenantId = randomUUID();
  const slug = buildTenantSlug(input.businessName, randomBytes(3).toString("hex"));

  const result = await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantId}, true)`;

    const tenant = await tx.tenant.create({
      data: {
        id: tenantId,
        name: input.businessName,
        displayName: input.businessName,
        slug,
        status: "TRIAL",
      },
    });

    const user = await tx.user.create({
      data: {
        email: input.email,
        name: input.ownerName,
        passwordHash,
      },
    });

    const membership = await tx.tenantMembership.create({
      data: {
        tenantId: tenant.id,
        userId: user.id,
        role: "OWNER",
        isActive: true,
      },
    });

    await recordAuditLog(tx, {
      tenantId: tenant.id,
      actorUserId: user.id,
      action: "TENANT_CREATED",
      entityType: "Tenant",
      entityId: tenant.id,
      metadata: {
        businessName: tenant.name,
        ownerEmail: user.email,
      },
    });

    return { tenant, user, membership };
  });

  const session = await createSession(result.user.id, result.tenant.id);

  return {
    tenant: {
      id: result.tenant.id,
      name: result.tenant.name,
      slug: result.tenant.slug,
    },
    user: {
      id: result.user.id,
      email: result.user.email,
      name: result.user.name,
      role: result.membership.role,
    },
    session,
  };
}

/**
 * Authenticates an existing user and resolves their active tenant membership.
 */
export async function authenticateUser(input: SignInInput) {
  const user = await db.user.findUnique({
    where: { email: input.email },
    include: {
      membership: {
        include: { tenant: true },
      },
    },
  });

  if (!user) {
    throw new AuthError("Invalid email or password", 401, "INVALID_CREDENTIALS");
  }

  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) {
    throw new AuthError("Invalid email or password", 401, "INVALID_CREDENTIALS");
  }

  if (!user.isActive || !user.membership || !user.membership.isActive) {
    throw new AuthError("Your account is inactive", 403, "ACCOUNT_INACTIVE");
  }

  if (user.membership.tenant.status === "SUSPENDED") {
    throw new AuthError("This workspace is currently suspended", 403, "TENANT_SUSPENDED");
  }

  const tenantId = user.membership.tenantId;

  await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantId}, true)`;
    await recordAuditLog(tx, {
      tenantId,
      actorUserId: user.id,
      action: "AUTH_SIGN_IN",
      entityType: "User",
      entityId: user.id,
    });
  });

  const session = await createSession(user.id, tenantId);

  return {
    tenant: {
      id: user.membership.tenant.id,
      name: user.membership.tenant.displayName || user.membership.tenant.name,
      slug: user.membership.tenant.slug,
    },
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.membership.role,
    },
    session,
  };
}
