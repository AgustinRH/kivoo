import { WEEKDAYS } from "@/lib/time";
import { ApiError } from "@/server/http";
import { db, prisma } from "@/server/prisma";
import { requireTenantAdmin } from "@/server/tenants";

const MAX_PAUSES = 21;

export type WeeklyPauseDto = {
  id: string;
  dayOfWeek: number;
  dayLabel: string;
  startTime: string;
  endTime: string;
  note: string | null;
};

export async function listWeeklyPauses(slug: string, request: Request): Promise<WeeklyPauseDto[]> {
  const tenant = await requireTenantAdmin(slug, request);
  const rows = await db(() =>
    prisma.weeklyPause.findMany({
      where: { tenantId: tenant.id },
    }),
  );
  const order = [1, 2, 3, 4, 5, 6, 0];
  return rows
    .sort((left, right) => order.indexOf(left.dayOfWeek) - order.indexOf(right.dayOfWeek) || left.startTime.localeCompare(right.startTime))
    .map(toDto);
}

export async function addWeeklyPauses(
  slug: string,
  request: Request,
  input: { days: number[]; startTime: string; endTime: string; note?: string },
): Promise<WeeklyPauseDto[]> {
  const tenant = await requireTenantAdmin(slug, request);
  const note = input.note?.trim() ? input.note.trim() : null;
  const days = [...new Set(input.days)];
  await db(() =>
    prisma.$transaction(async (tx) => {
      const current = await tx.weeklyPause.findMany({
        where: { tenantId: tenant.id },
        select: { dayOfWeek: true, startTime: true, endTime: true },
      });
      if (current.length + days.length > MAX_PAUSES) {
        throw new ApiError(400, "Hay demasiadas pausas semanales", "RANGE");
      }
      for (const dayOfWeek of days) {
        const clash = current.some(
          (pause) => pause.dayOfWeek === dayOfWeek && pause.startTime < input.endTime && pause.endTime > input.startTime,
        );
        if (clash) throw new ApiError(409, "Esa pausa se solapa con otra del mismo día", "OVERLAP");
      }
      await tx.weeklyPause.createMany({
        data: days.map((dayOfWeek) => ({
          tenantId: tenant.id,
          dayOfWeek,
          startTime: input.startTime,
          endTime: input.endTime,
          note,
        })),
      });
    }),
  );
  return listWeeklyPauses(slug, request);
}

export async function removeWeeklyPauses(slug: string, request: Request, ids: string[]): Promise<WeeklyPauseDto[]> {
  const tenant = await requireTenantAdmin(slug, request);
  await db(() =>
    prisma.weeklyPause.deleteMany({
      where: { tenantId: tenant.id, id: { in: ids } },
    }),
  );
  return listWeeklyPauses(slug, request);
}

function toDto(row: { id: string; dayOfWeek: number; startTime: string; endTime: string; note: string | null }): WeeklyPauseDto {
  return {
    id: row.id,
    dayOfWeek: row.dayOfWeek,
    dayLabel: WEEKDAYS.find((day) => day.dayOfWeek === row.dayOfWeek)?.label ?? "Día",
    startTime: row.startTime,
    endTime: row.endTime,
    note: row.note,
  };
}
