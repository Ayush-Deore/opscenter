import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { getAuthContext } from "@/modules/auth/session";
import { businessProfileSchema } from "@/modules/tenants/profile.schemas";
import {
  getBusinessProfile,
  updateBusinessProfile,
} from "@/modules/tenants/profile.service";

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const profile = await getBusinessProfile(ctx);
    return NextResponse.json({ profile });
  } catch (error) {
    return handleApiError(error, "Unable to load business profile");
  }
}

export async function PATCH(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = businessProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const profile = await updateBusinessProfile(ctx, parsed.data);
    return NextResponse.json({ profile });
  } catch (error) {
    return handleApiError(error, "Unable to update business profile");
  }
}
