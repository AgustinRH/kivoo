import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/server/auth-cookie";

export async function POST() {
  return clearSessionCookie(NextResponse.json({ ok: true }));
}
