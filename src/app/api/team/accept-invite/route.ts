import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { setSessionCookie } from "@/modules/auth/session";
import { acceptInviteSchema } from "@/modules/memberships/team.schemas";
import { acceptInvitation } from "@/modules/memberships/team.service";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = acceptInviteSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const result = await acceptInvitation(parsed.data);
    await setSessionCookie(result.session.rawToken, result.session.expiresAt);

    return NextResponse.json({ user: result.user });
  } catch (error) {
    return handleApiError(error, "Unable to accept invitation");
  }
}
