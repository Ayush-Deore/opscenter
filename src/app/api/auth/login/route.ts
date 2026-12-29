import { NextResponse } from "next/server";
import { AuthError, authenticateUser } from "@/modules/auth/auth.service";
import { signInSchema } from "@/modules/auth/schemas";
import { setSessionCookie } from "@/modules/auth/session";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = signInSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const result = await authenticateUser(parsed.data);
    await setSessionCookie(result.session.rawToken, result.session.expiresAt);

    return NextResponse.json({
      tenant: result.tenant,
      user: result.user,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode }
      );
    }
    console.error("Login error:", error);
    return NextResponse.json({ error: "Unable to sign in" }, { status: 500 });
  }
}
