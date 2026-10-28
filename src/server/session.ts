import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySession, type SessionPayload } from "@/lib/session-token";

export async function getSession(): Promise<SessionPayload | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySession(token);
}

export function canManageTenant(session: SessionPayload | null, tenant: { id: string }): boolean {
  if (!session) return false;
  if (session.role === "SUPER_ADMIN") return true;
  return session.role === "TENANT_OWNER" && session.tenantId === tenant.id;
}
