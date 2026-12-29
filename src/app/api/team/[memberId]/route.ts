import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { getAuthContext } from "@/modules/auth/session";
import { updateMemberSchema } from "@/modules/memberships/team.schemas";
import { updateTeamMember } from "@/modules/memberships/team.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ memberId: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { memberId } = await context.params;
    const body = await request.json();
    const parsed = updateMemberSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const member = await updateTeamMember(ctx, memberId, parsed.data);
    return NextResponse.json({ member });
  } catch (error) {
    return handleApiError(error, "Unable to update team member");
  }
}
