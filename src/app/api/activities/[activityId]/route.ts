import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import {
  updateActivityStatus,
  updateActivityStatusSchema,
} from "@/modules/activities/activity.service";
import { getAuthContext } from "@/modules/auth/session";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ activityId: string }> }
) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { activityId } = await context.params;
    const body = await request.json();
    const parsed = updateActivityStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Validation failed" }, { status: 400 });
    }

    const activity = await updateActivityStatus(
      ctx,
      activityId,
      parsed.data.status
    );
    return NextResponse.json({ activity });
  } catch (error) {
    return handleApiError(error, "Unable to update activity");
  }
}
