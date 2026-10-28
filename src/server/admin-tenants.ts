import type { SubscriptionStatus, Tenant, User } from "@prisma/client";
import { generateAdminKey, hashAdminKey } from "@/server/admin-key";
import { ApiError } from "@/server/http";
import { db, prisma } from "@/server/prisma";
import { getStripe } from "@/server/stripe";
import { getSession } from "@/server/session";
import { planByKey } from "@/lib/plans";
import { subscriptionAcceptsBookings } from "@/lib/subscription";
import type { ManagedTenant, PublicNicheName } from "@/lib/types";
import type { AdminCreateTenantInput, AdminUpdateTenantInput } from "@/lib/validators";

const TRADE_COLORS: Record<PublicNicheName, { primaryColor: string; secondaryColor: string; accentColor: string }> = {
  AESTHETICS: { primaryColor: "#6D28D9", secondaryColor: "#F5F3FF", accentColor: "#DB2777" },
  BARBER: { primaryColor: "#3B2A2F", secondaryColor: "#F7F1EA", accentColor: "#A65D46" },
  TATTOO: { primaryColor: "#1C1917", secondaryColor: "#F6F1EA", accentColor: "#B4533A" },
  PHOTO: { primaryColor: "#1E293B", secondaryColor: "#F8FAFC", accentColor: "#6366F1" },
  TRAINING: { primaryColor: "#14532D", secondaryColor: "#F0FDF4", accentColor: "#EA580C" },
  DETAILING: { primaryColor: "#0F172A", secondaryColor: "#F8FAFC", accentColor: "#0284C7" },
};

type TenantWithOwner = Tenant & {
  users: Pick<User, "id" | "name" | "email" | "role">[];
  _count: { services: number; bookings: number };
};

export async function requireSuperAdmin() {
  const session = await getSession();
  if (!session || session.role !== "SUPER_ADMIN") {
    throw new ApiError(403, "Solo el administrador puede hacer esto", "FORBIDDEN");
  }
  return session;
}

function toManagedTenant(tenant: TenantWithOwner): ManagedTenant {
  const owner = tenant.users.find((user) => user.role === "TENANT_OWNER") ?? null;
  return {
    id: tenant.id,
    name: tenant.name,
    slug: tenant.slug,
    niche: tenant.niche,
    logoUrl: tenant.logoUrl,
    primaryColor: tenant.primaryColor,
    secondaryColor: tenant.secondaryColor,
    accentColor: tenant.accentColor,
    depositsEnabled: tenant.depositsEnabled,
    planKey: tenant.planKey,
    subscriptionStatus: tenant.subscriptionStatus,
    trialEndsAt: tenant.trialEndsAt?.toISOString() ?? null,
    bookingsOpen: subscriptionAcceptsBookings(tenant),
    hasStripeCustomer: Boolean(tenant.stripeCustomerId),
    maxServices: tenant.maxServices,
    maxBookingsPerMonth: tenant.maxBookingsPerMonth,
    serviceCount: tenant._count.services,
    bookingCount: tenant._count.bookings,
    owner: owner ? { name: owner.name, email: owner.email } : null,
  };
}

const tenantInclude = {
  users: { select: { id: true, name: true, email: true, role: true } },
  _count: { select: { services: true, bookings: true } },
} as const;

export async function getManagedTenant(slug: string): Promise<ManagedTenant> {
  const tenant = await db(() => prisma.tenant.findUnique({ where: { slug }, include: tenantInclude }));
  if (!tenant) throw new ApiError(404, "No existe ese negocio", "NOT_FOUND");
  return toManagedTenant(tenant);
}

export async function createManagedTenant(input: AdminCreateTenantInput): Promise<ManagedTenant> {
  const colors = TRADE_COLORS[input.niche];
  const plan = planByKey(input.plan);
  if (!plan) throw new ApiError(400, "Elige un plan", "PLAN");
  const tenant = await db(() =>
    prisma.$transaction(async (tx) => {
      const existingEmail = await tx.user.findUnique({ where: { email: input.email } });
      if (existingEmail) throw new ApiError(409, "Ya hay una cuenta con ese email", "EMAIL_TAKEN");
      const existingSlug = await tx.tenant.findUnique({ where: { slug: input.slug } });
      if (existingSlug) throw new ApiError(409, "Esa dirección ya está ocupada", "SLUG_TAKEN");
      const created = await tx.tenant.create({
        data: {
          name: input.name,
          slug: input.slug,
          niche: input.niche,
          depositsEnabled: input.depositsEnabled,
          ...colors,
          adminKeyHash: hashAdminKey(generateAdminKey()),
          planKey: plan.key,
          maxServices: plan.maxServices,
          maxBookingsPerMonth: plan.maxBookingsPerMonth,
          subscriptionStatus: input.subscriptionStatus,
          trialEndsAt: input.trialEndsAt ? new Date(input.trialEndsAt) : null,
          ...(input.hours.days.length ? { availability: { create: input.hours.days } } : {}),
          users: {
            create: {
              email: input.email,
              name: input.ownerName,
              passwordHash: hashAdminKey(input.password),
              role: "TENANT_OWNER",
            },
          },
        },
        include: tenantInclude,
      });
      return created;
    }),
  );
  return toManagedTenant(tenant);
}

export async function updateManagedTenant(slug: string, input: AdminUpdateTenantInput): Promise<ManagedTenant> {
  const password = input.ownerPassword?.trim() ?? "";
  const tenant = await db(() =>
    prisma.$transaction(async (tx) => {
      const current = await tx.tenant.findUnique({ where: { slug }, include: tenantInclude });
      if (!current) throw new ApiError(404, "No existe ese negocio", "NOT_FOUND");
      const owner = current.users.find((user) => user.role === "TENANT_OWNER") ?? null;
      if (!owner && password.length < 8) {
        throw new ApiError(400, "Este negocio no tiene dueño. Escribe una contraseña de al menos 8 caracteres", "PASSWORD");
      }
      const emailOwner = await tx.user.findUnique({ where: { email: input.ownerEmail } });
      if (emailOwner && emailOwner.id !== owner?.id) {
        throw new ApiError(409, "Ya hay una cuenta con ese email", "EMAIL_TAKEN");
      }
      await tx.tenant.update({
        where: { id: current.id },
        data: {
          name: input.name,
          niche: input.niche,
          depositsEnabled: input.depositsEnabled,
          logoUrl: input.logoUrl,
          primaryColor: input.primaryColor,
          secondaryColor: input.secondaryColor,
          accentColor: input.accentColor,
          maxServices: input.maxServices,
          maxBookingsPerMonth: input.maxBookingsPerMonth,
          planKey: input.planKey,
          subscriptionStatus: input.subscriptionStatus as SubscriptionStatus,
          trialEndsAt: input.trialEndsAt ? new Date(input.trialEndsAt) : null,
        },
      });
      if (owner) {
        await tx.user.update({
          where: { id: owner.id },
          data: {
            name: input.ownerName,
            email: input.ownerEmail,
            ...(password ? { passwordHash: hashAdminKey(password) } : {}),
          },
        });
      } else {
        await tx.user.create({
          data: {
            email: input.ownerEmail,
            name: input.ownerName,
            passwordHash: hashAdminKey(password),
            role: "TENANT_OWNER",
            tenantId: current.id,
          },
        });
      }
      const next = await tx.tenant.findUnique({ where: { id: current.id }, include: tenantInclude });
      if (!next) throw new ApiError(404, "No existe ese negocio", "NOT_FOUND");
      return next;
    }),
  );
  return toManagedTenant(tenant);
}

export async function deleteManagedTenant(slug: string, confirmSlug: string): Promise<void> {
  if (confirmSlug !== slug) {
    throw new ApiError(400, "Escribe la dirección del negocio para confirmar el borrado", "CONFIRM");
  }
  const current = await db(() => prisma.tenant.findUnique({ where: { slug } }));
  if (!current) throw new ApiError(404, "No existe ese negocio", "NOT_FOUND");
  if (current.stripeSubscriptionId) {
    try {
      await getStripe().subscriptions.cancel(current.stripeSubscriptionId);
    } catch (error) {
      console.error(error);
      throw new ApiError(502, "No se pudo cancelar la suscripción en Stripe. El negocio sigue en Kivoo.", "STRIPE_CANCEL");
    }
  }
  await db(() =>
    prisma.$transaction(async (tx) => {
      await tx.booking.deleteMany({ where: { tenantId: current.id } });
      await tx.tenant.delete({ where: { id: current.id } });
    }),
  );
}
