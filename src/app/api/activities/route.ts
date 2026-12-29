import { ActivityStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import {
  createActivity,
  createActivitySchema,
  listActivities,
} from "@/modules/activities/activity.service";
import { getAuthContext } from "@/modules/auth/session";

export async function GET(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { searchParams } = new URL(request.url);
    const items = await listActivities(ctx, {
      customerId: searchParams.get("customerId") ?? undefined,
      status: (searchParams.get("status") as ActivityStatus | null) ?? undefined,
      overdueOnly: searchParams.get("overdueOnly") === "true",
    });
    return NextResponse.json({ items });
  } catch (error) {
    return handleApiError(error, "Unable to list activities");
  }
}

export async function POST(request: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await request.json();
    const parsed = createActivitySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const activity = await createActivity(ctx, parsed.data);
    return NextResponse.json({ activity }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Unable to log activity");
  }
}
