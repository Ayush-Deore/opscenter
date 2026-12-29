import { Prisma, PrismaClient } from "@prisma/client";
import { db } from "@/lib/db";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Executes a callback inside a PostgreSQL transaction with `app.current_tenant_id`
 * set locally so Row Level Security (RLS) policies enforce tenant isolation.
 */
export async function withTenantTx<T>(
  tenantId: string,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
  client: PrismaClient = db
): Promise<T> {
  if (!UUID_REGEX.test(tenantId)) {
    throw new Error("Invalid tenantId format");
  }

  return client.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantId}, true)`;
    return fn(tx);
  });
}

/**
 * Generates a URL-safe slug from a business name with a short random suffix.
 */
export function buildTenantSlug(businessName: string, suffix?: string): string {
  const base = businessName
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

  const cleanBase = base || "workspace";
  return suffix ? `${cleanBase}-${suffix}` : cleanBase;
}
