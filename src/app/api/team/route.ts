import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { getAuthContext } from "@/modules/auth/session";
import {
  createEmployeeDirectSchema,
  createInviteSchema,
} from "@/modules/memberships/team.schemas";
import {
  createEmployeeDirect,
  createInvitation,
  listTeamMembersAndInvites,
} from "@/modules/memberships/team.service";

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const data = await listTeamMembersAndInvites(ctx);
    return NextResponse.json(data);
  } catch (error) {
    return handleApiError(error, "Unable to load team");
  }
}

export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const mode = body?.mode === "direct" ? "direct" : "invite";

    if (mode === "direct") {
      const parsed = createEmployeeDirectSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          {
            error: "Validation failed",
            details: parsed.error.flatten().fieldErrors,
          },
          { status: 400 }
        );
      }
      const member = await createEmployeeDirect(ctx, parsed.data);
      return NextResponse.json({ member }, { status: 201 });
    }

    const parsed = createInviteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const result = await createInvitation(ctx, parsed.data);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Unable to add team member");
  }
}
