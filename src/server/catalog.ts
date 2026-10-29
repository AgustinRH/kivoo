import { subscriptionAcceptsBookings } from "@/lib/subscription";
import type { NicheName } from "@/lib/types";
import { ratingSummaries } from "@/server/reviews";
import { db, prisma } from "@/server/prisma";

export async function listCatalog() {
  const tenants = await db(() =>
    prisma.tenant.findMany({
      where: { services: { some: { isActive: true } } },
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
  const ratings = await ratingSummaries(bookable.map((tenant) => tenant.id));

  return {
    venues: bookable.map((tenant) => {
      const rating = ratings.get(tenant.id) ?? { average: 0, count: 0 };
      return {
        name: tenant.name,
        slug: tenant.slug,
        niche: tenant.niche as NicheName,
        address: tenant.address,
        accentColor: tenant.accentColor,
        ratingAverage: rating.average,
        ratingCount: rating.count,
        services: tenant.services,
      };
    }),
  };
}
