import { NextResponse } from "next/server";
import { AuthError, registerWorkspaceAndOwner } from "@/modules/auth/auth.service";
import { registerWorkspaceSchema } from "@/modules/auth/schemas";
import { setSessionCookie } from "@/modules/auth/session";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = registerWorkspaceSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const result = await registerWorkspaceAndOwner(parsed.data);
    await setSessionCookie(result.session.rawToken, result.session.expiresAt);

    return NextResponse.json(
      {
        tenant: result.tenant,
        user: result.user,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode }
      );
    }
    console.error("Register error:", error);
    return NextResponse.json(
      { error: "Unable to create workspace" },
      { status: 500 }
    );
  }
}
