import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  clearSessionCookie,
  destroySessionByToken,
  SESSION_COOKIE_NAME,
} from "@/modules/auth/session";

export async function POST() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (rawToken) {
    await destroySessionByToken(rawToken);
  }
  await clearSessionCookie();

  return NextResponse.json({ ok: true });
}
