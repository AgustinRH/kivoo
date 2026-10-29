import { generateAdminKey, hashAdminKey, verifyAdminKey } from "@/server/admin-key";
import { ApiError } from "@/server/http";
import { db, prisma } from "@/server/prisma";
import { planByKey } from "@/lib/plans";
import type { SessionPayload } from "@/lib/session-token";
import { destinationForSession } from "@/lib/panel-path";
import type { ClientRegisterInput, LoginInput, RegisterInput } from "@/lib/validators";

const DUMMY_PASSWORD_HASH = hashAdminKey("kivoo-placeholder-password");

export async function authenticate(input: LoginInput) {
  const user = await db(() =>
    prisma.user.findUnique({
      where: { email: input.email },
      include: { tenant: { select: { id: true, slug: true } } },
    }),
  );
  const valid = verifyAdminKey(input.password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);
  if (!user || !valid) {
    throw new ApiError(401, "Email o contraseña incorrectos", "INVALID_CREDENTIALS");
  }
  return user;
}

export async function registerBusiness(input: RegisterInput) {
  const passwordHash = hashAdminKey(input.password);
  const adminKeyHash = hashAdminKey(generateAdminKey());
  return db(() =>
    prisma.$transaction(async (tx) => {
      const existingEmail = await tx.user.findUnique({ where: { email: input.email } });
      if (existingEmail) throw new ApiError(409, "Ya hay una cuenta con ese email", "EMAIL_TAKEN");
      const existingSlug = await tx.tenant.findUnique({ where: { slug: input.slug } });
      if (existingSlug) throw new ApiError(409, "Esa dirección ya está ocupada", "SLUG_TAKEN");
      const plan = planByKey(input.plan);
      if (!plan) throw new ApiError(400, "Elige un plan", "PLAN");
      const tenant = await tx.tenant.create({
        data: {
          name: input.name,
          slug: input.slug,
          niche: input.niche,
          adminKeyHash,
          planKey: plan.key,
          maxServices: plan.maxServices,
          maxBookingsPerMonth: plan.maxBookingsPerMonth,
          subscriptionStatus: "INCOMPLETE",
          ...(input.hours.days.length ? { availability: { create: input.hours.days } } : {}),
        },
      });
      const user = await tx.user.create({
        data: {
          email: input.email,
          name: input.ownerName,
          passwordHash,
          role: "TENANT_OWNER",
          tenantId: tenant.id,
        },
      });
      return { user, tenant };
    }),
  );
}

export async function registerClient(input: ClientRegisterInput) {
  const passwordHash = hashAdminKey(input.password);
  const existing = await db(() => prisma.user.findUnique({ where: { email: input.email } }));
  if (existing?.role === "TENANT_OWNER" || existing?.role === "SUPER_ADMIN") {
    throw new ApiError(409, "Ese email ya es de un negocio. Usa otro para tus citas.", "EMAIL_TAKEN");
  }
  if (existing) throw new ApiError(409, "Ya hay una cuenta con ese email", "EMAIL_TAKEN");
  return db(() =>
    prisma.user.create({
      data: {
        email: input.email,
        name: input.name,
        passwordHash,
        role: "CLIENT",
      },
    }),
  );
}

export function redirectForSession(session: Pick<SessionPayload, "role" | "slug" | "name" | "email">, next: string | null | undefined): string {
  return destinationForSession(session, next) ?? "/";
}

export function sessionFromUser(user: {
  id: string;
  email: string;
  name: string;
  role: SessionPayload["role"];
  tenantId: string | null;
  tenant?: { slug: string } | null;
}): SessionPayload {
  return {
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    tenantId: user.tenantId,
    slug: user.tenant?.slug ?? null,
  };
}
