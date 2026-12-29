import { NextResponse } from "next/server";
import { getAuthContext } from "@/modules/auth/session";

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return NextResponse.json({
    user: {
      id: ctx.userId,
      email: ctx.email,
      name: ctx.name,
      role: ctx.role,
    },
    tenant: {
      id: ctx.tenantId,
      name: ctx.tenantName,
      slug: ctx.tenantSlug,
      status: ctx.tenantStatus,
    },
  });
}
