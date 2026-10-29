import type { Tenant } from "@prisma/client";
import { generateAdminKey, hashAdminKey } from "@/server/admin-key";
import { ApiError } from "@/server/http";
import { toAdminTenant, toPublicTenant } from "@/server/mappers";
import { db, prisma } from "@/server/prisma";
import { canManageTenant, getSession } from "@/server/session";
import { subscriptionAcceptsBookings, trialHasEnded } from "@/lib/subscription";
import { DEFAULT_OPENING_HOURS } from "@/lib/time";
import type { CreateTenantInput } from "@/lib/validators";

export function monthStart(date = new Date()): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

export function assertListed(tenant: Pick<Tenant, "listed">): void {
  if (tenant.listed) return;
  throw new ApiError(404, "Ese local no está disponible", "NOT_FOUND");
}

export function assertSubscriptionActive(tenant: Tenant): void {
  if (subscriptionAcceptsBookings(tenant)) return;
  const message = trialHasEnded(tenant)
    ? "La prueba gratuita ha terminado. Reactiva la suscripción para crear citas."
    : "La suscripción no permite crear citas.";
  throw new ApiError(403, message, "SUBSCRIPTION_INACTIVE");
}

export async function requireTenant(slug: string): Promise<Tenant> {
  const tenant = await db(() => prisma.tenant.findUnique({ where: { slug } }));
  if (!tenant) throw new ApiError(404, "No existe ese espacio", "NOT_FOUND");
  return tenant;
}

export async function requireTenantAdmin(slug: string, _request: Request): Promise<Tenant> {
  const tenant = await requireTenant(slug);
  const session = await getSession();
  if (!session) throw new ApiError(401, "Inicia sesión para continuar", "UNAUTHORIZED");
  if (session.role !== "SUPER_ADMIN" && session.role !== "TENANT_OWNER") {
    throw new ApiError(403, "Tu cuenta no puede abrir el panel", "FORBIDDEN");
  }
  if (session.role === "TENANT_OWNER" && session.tenantId !== tenant.id) {
    throw new ApiError(403, "No puedes acceder a los datos de otro negocio", "FORBIDDEN");
  }
  return tenant;
}

export async function listTenants() {
  const tenants = await db(() =>
    prisma.tenant.findMany({ orderBy: { createdAt: "desc" } }),
  );
  return tenants.map(toPublicTenant);
}

export async function createTenant(input: CreateTenantInput) {
  const adminKey = generateAdminKey();
  const tenant = await db(() =>
    prisma.tenant.create({
      data: {
        name: input.name,
        slug: input.slug,
        niche: input.niche,
        logoUrl: input.logoUrl,
        primaryColor: input.primaryColor,
        secondaryColor: input.secondaryColor,
        accentColor: input.accentColor,
        adminKeyHash: hashAdminKey(adminKey),
        planKey: "estudio",
        maxServices: 50,
        maxBookingsPerMonth: 1000,
        subscriptionStatus: "ACTIVE",
        availability: { create: DEFAULT_OPENING_HOURS },
      },
    }),
  );
  return { ...toPublicTenant(tenant), adminKey };
}

export async function getTenantView(slug: string, _request: Request) {
  const tenant = await requireTenant(slug);
  const session = await getSession();
  const manage = canManageTenant(session, tenant);
  if (!manage) assertListed(tenant);
  if (!manage) return toPublicTenant(tenant);
  const [serviceCount, monthlyBookingCount] = await db(() =>
    prisma.$transaction([
      prisma.service.count({ where: { tenantId: tenant.id } }),
      prisma.booking.count({
        where: {
          tenantId: tenant.id,
          createdAt: { gte: monthStart() },
          status: { not: "CANCELLED" },
        },
      }),
    ]),
  );
  return toAdminTenant(tenant, { serviceCount, monthlyBookingCount });
}
