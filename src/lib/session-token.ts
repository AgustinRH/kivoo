import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "kivoo_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7;

const ROLES = ["SUPER_ADMIN", "TENANT_OWNER", "CLIENT"] as const;

export type SessionRole = (typeof ROLES)[number];

export type SessionPayload = {
  sub: string;
  email: string;
  name: string;
  role: SessionRole;
  tenantId: string | null;
  slug: string | null;
};

function secretKey(): Uint8Array | null {
  const value = process.env.AUTH_SECRET;
  if (!value || value.length < 32) return null;
  return new TextEncoder().encode(value);
}

function isRole(value: unknown): value is SessionRole {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

export async function signSession(payload: SessionPayload): Promise<string> {
  const key = secretKey();
  if (!key) throw new Error("AUTH_SECRET");
  return new SignJWT({
    email: payload.email,
    name: payload.name,
    role: payload.role,
    tenantId: payload.tenantId,
    slug: payload.slug,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(key);
}

export async function verifySession(token: string): Promise<SessionPayload | null> {
  const key = secretKey();
  if (!key) return null;
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
    if (!payload.sub || !isRole(payload.role) || typeof payload.email !== "string") return null;
    return {
      sub: payload.sub,
      email: payload.email,
      name: typeof payload.name === "string" ? payload.name : "",
      role: payload.role,
      tenantId: typeof payload.tenantId === "string" ? payload.tenantId : null,
      slug: typeof payload.slug === "string" ? payload.slug : null,
    };
  } catch {
    return null;
  }
}
