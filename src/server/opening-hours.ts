import { refreshVenueStaff } from "@/server/staff";
import { db, prisma } from "@/server/prisma";
import { assertListed, requireTenant, requireTenantAdmin } from "@/server/tenants";
import type { AvailabilityInput } from "@/lib/validators";

export type OpeningHour = {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
};

export async function listOpeningHours(slug: string, request: Request): Promise<OpeningHour[]> {
  const tenant = await requireTenantAdmin(slug, request);
  const rows = await db(() =>
    prisma.availability.findMany({
      where: { tenantId: tenant.id },
      orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
    }),
  );
  return rows.map((row) => ({
    dayOfWeek: row.dayOfWeek,
    startTime: row.startTime,
    endTime: row.endTime,
  }));
}

export async function listPublicHours(slug: string): Promise<OpeningHour[]> {
  const tenant = await requireTenant(slug);
  assertListed(tenant);
  const rows = await db(() =>
    prisma.availability.findMany({
      where: { tenantId: tenant.id },
      orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
    }),
  );
  return rows.map((row) => ({
    dayOfWeek: row.dayOfWeek,
    startTime: row.startTime,
    endTime: row.endTime,
  }));
}

export async function replaceOpeningHours(slug: string, request: Request, input: AvailabilityInput) {
  const tenant = await requireTenantAdmin(slug, request);
  await db(() =>
    prisma.$transaction(async (tx) => {
      await tx.availability.deleteMany({ where: { tenantId: tenant.id } });
      if (input.days.length > 0) {
        await tx.availability.createMany({
          data: input.days.map((day) => ({
            tenantId: tenant.id,
            dayOfWeek: day.dayOfWeek,
            startTime: day.startTime,
            endTime: day.endTime,
          })),
        });
      }
      await refreshVenueStaff(tx, tenant.id);
    }),
  );
  return listOpeningHours(slug, request);
}
