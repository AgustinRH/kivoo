import { connection } from "next/server";
import { subscriptionAcceptsBookings } from "@/lib/subscription";
import { toPublicTenant, toServiceDto } from "@/server/mappers";
import { db, prisma } from "@/server/prisma";
import { ratingSummary, type RatingSummary } from "@/server/reviews";
import type { PublicTenant, ServiceDto } from "@/lib/types";

export type PublicHour = { dayOfWeek: number; startTime: string; endTime: string };

export type PublicSite = {
  tenant: PublicTenant;
  services: ServiceDto[];
  hours: PublicHour[];
  rating: RatingSummary;
};

export async function loadPublicSite(slug: string): Promise<PublicSite | null> {
  await connection();
  const tenant = await db(() =>
    prisma.tenant.findUnique({
      where: { slug },
      include: {
        services: { where: { isActive: true }, orderBy: { name: "asc" } },
        availability: { orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }] },
      },
    }),
  );
  if (!tenant) return null;
  return {
    tenant: toPublicTenant(tenant),
    services: tenant.services.map(toServiceDto),
    hours: tenant.availability.map((row) => ({
      dayOfWeek: row.dayOfWeek,
      startTime: row.startTime,
      endTime: row.endTime,
    })),
    rating: await ratingSummary(tenant.id),
  };
}

export async function loadPublicService(slug: string, serviceId: string) {
  await connection();
  return db(() =>
    prisma.service.findFirst({
      where: { id: serviceId, isActive: true, tenant: { slug } },
      select: { name: true, tenant: { select: { name: true } } },
    }),
  );
}

export async function listIndexableTenants() {
  await connection();
  const tenants = await db(() =>
    prisma.tenant.findMany({
      where: { services: { some: { isActive: true } } },
      select: { slug: true, updatedAt: true, subscriptionStatus: true, trialEndsAt: true },
      orderBy: { slug: "asc" },
    }),
  );
  return tenants.filter((tenant) => subscriptionAcceptsBookings(tenant));
}
