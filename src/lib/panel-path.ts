const RESERVED_RETURN = new Set([
  "dashboard",
  "api",
  "success",
  "t",
  "logo",
  "login",
  "register",
  "super-admin",
  "espacios",
  "explorar",
  "aviso-legal",
  "privacidad",
  "cookies",
  "condiciones",
  "encargado",
  "cita",
  "cuenta",
]);

export type AccountSession = {
  role: "SUPER_ADMIN" | "TENANT_OWNER" | "CLIENT";
  slug: string | null;
  name: string;
  email: string;
};

export function panelPath(session: AccountSession | null | undefined): string | null {
  if (!session) return null;
  if (session.role === "SUPER_ADMIN") return "/super-admin";
  if (session.role === "TENANT_OWNER" && session.slug) return `/dashboard/${session.slug}`;
  if (session.role === "CLIENT") return "/cuenta";
  return null;
}

export function clientReturnPath(path: string): boolean {
  if (path === "/cuenta" || (path.startsWith("/cuenta/") && !path.startsWith("/cuenta/alta"))) return true;
  if (/^\/cita\/[A-Za-z0-9_-]+$/.test(path)) return true;
  const match = path.match(/^\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\/book\/[a-z0-9]+)?$/);
  if (!match || !match[1]) return false;
  return !RESERVED_RETURN.has(match[1]);
}

export function destinationForSession(session: AccountSession | null | undefined, next: string | null | undefined): string | null {
  const home = panelPath(session);
  if (!home || !session) return null;
  const safe = next && next.startsWith("/") && !next.startsWith("//") ? next : null;
  if (!safe) return home;
  if (session.role === "SUPER_ADMIN" && (safe.startsWith("/super-admin") || safe.startsWith("/dashboard"))) return safe;
  if (session.role === "TENANT_OWNER" && (safe === home || safe.startsWith(`${home}/`))) return safe;
  if (session.role === "CLIENT" && clientReturnPath(safe)) return safe;
  return home;
}
