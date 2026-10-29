import { addCalendarDays, todayInBusinessZone } from "@/lib/time";
import type { DeleteTimeBlocksInput, TimeBlockInput } from "@/lib/validators";
import { ApiError } from "@/server/http";
import { db, prisma } from "@/server/prisma";
import { refreshVenueStaff } from "@/server/staff";
import { requireTenantAdmin } from "@/server/tenants";

export type TimeBlockDto = {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  note: string | null;
};

export async function listTimeBlocks(slug: string, request: Request): Promise<TimeBlockDto[]> {
  const tenant = await requireTenantAdmin(slug, request);
  const from = addCalendarDays(todayInBusinessZone(), -7);
  const rows = await db(() =>
    prisma.timeBlock.findMany({
      where: { tenantId: tenant.id, date: { gte: from } },
      orderBy: [{ date: "asc" }, { startTime: "asc" }],
      take: 200,
    }),
  );
  return rows.map((row) => ({
    id: row.id,
    date: row.date,
    startTime: row.startTime,
    endTime: row.endTime,
    note: row.note,
  }));
}

export async function addTimeBlock(slug: string, request: Request, input: TimeBlockInput): Promise<TimeBlockDto[]> {
  const tenant = await requireTenantAdmin(slug, request);
  const today = todayInBusinessZone();
  if (input.date < addCalendarDays(today, -30) || input.date > addCalendarDays(today, 730)) {
    throw new ApiError(400, "La fecha tiene que estar entre el último mes y los próximos dos años", "RANGE");
  }
  const note = input.note?.trim() ? input.note.trim() : null;
  await db(() =>
    prisma.$transaction(async (tx) => {
      await tx.timeBlock.create({
        data: {
          tenantId: tenant.id,
          date: input.date,
          startTime: input.startTime,
          endTime: input.endTime,
          note,
        },
      });
      await refreshVenueStaff(tx, tenant.id);
    }),
  );
  return listTimeBlocks(slug, request);
}

export async function removeTimeBlocks(slug: string, request: Request, input: DeleteTimeBlocksInput): Promise<TimeBlockDto[]> {
  const tenant = await requireTenantAdmin(slug, request);
  await db(() =>
    prisma.$transaction(async (tx) => {
      await tx.timeBlock.deleteMany({
        where: { tenantId: tenant.id, id: { in: input.ids } },
      });
      await refreshVenueStaff(tx, tenant.id);
    }),
  );
  return listTimeBlocks(slug, request);
}
