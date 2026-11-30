import { NextRequest, NextResponse } from "next/server";
import { sessionClient } from "@/lib/server";
export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const origin = process.env.APP_URL || req.nextUrl.origin;
  if (code) {
    const db = await sessionClient();
    const { error } = await db.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL("/?reset=1", origin));
  }
  return NextResponse.redirect(new URL("/?reset=error", origin));
}
