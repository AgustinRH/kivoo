import { subscriptionAcceptsBookings } from "@/lib/subscription";
import type { NicheName } from "@/lib/types";
import { db, prisma } from "@/server/prisma";

export async function listCatalog() {
  const tenants = await db(() =>
    prisma.tenant.findMany({
      where: { listed: true, services: { some: { isActive: true } } },
      select: {
        id: true,
        name: true,
        slug: true,
        niche: true,
        address: true,
        accentColor: true,
        subscriptionStatus: true,
        trialEndsAt: true,
        services: {
          where: { isActive: true },
          orderBy: { name: "asc" },
          select: { name: true },
        },
      },
      orderBy: { name: "asc" },
    }),
  );
  const bookable = tenants.filter((tenant) => subscriptionAcceptsBookings(tenant));

  return {
    venues: bookable.map((tenant) => ({
      name: tenant.name,
      slug: tenant.slug,
      niche: tenant.niche as NicheName,
      address: tenant.address,
      accentColor: tenant.accentColor,
      services: tenant.services,
    })),
  };
}
