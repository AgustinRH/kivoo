import { NextResponse } from "next/server";
import type { AccountSession } from "@/lib/panel-path";
import { getSession } from "@/server/session";

export async function GET() {
  const session = await getSession();
  if (!session || (session.role !== "SUPER_ADMIN" && session.role !== "TENANT_OWNER" && session.role !== "CLIENT")) {
    return NextResponse.json({ session: null satisfies AccountSession | null });
  }
  const account: AccountSession = {
    role: session.role,
    slug: session.slug,
    name: session.name,
    email: session.email,
  };
  return NextResponse.json({ session: account });
}
