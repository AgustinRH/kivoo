import { addCalendarDays, datesBetween, todayInBusinessZone } from "@/lib/time";
import type { ClosureRangeInput, DeleteClosuresInput } from "@/lib/validators";
import { ApiError } from "@/server/http";
import { db, prisma } from "@/server/prisma";
import { requireTenantAdmin } from "@/server/tenants";

const MAX_DAYS = 92;

export type ClosureDto = {
  date: string;
  kind: "CLOSED" | "VACATION";
  note: string | null;
};

export async function listClosures(slug: string, request: Request): Promise<ClosureDto[]> {
  const tenant = await requireTenantAdmin(slug, request);
  const from = addCalendarDays(todayInBusinessZone(), -7);
  const rows = await db(() =>
    prisma.closure.findMany({
      where: { tenantId: tenant.id, date: { gte: from } },
      orderBy: { date: "asc" },
      take: 400,
    }),
  );
  return rows.map((row) => ({ date: row.date, kind: row.kind, note: row.note }));
}

export async function addClosures(slug: string, request: Request, input: ClosureRangeInput): Promise<ClosureDto[]> {
  const tenant = await requireTenantAdmin(slug, request);
  const dates = datesBetween(input.from, input.to);
  if (dates.length === 0 || dates.length > MAX_DAYS) {
    throw new ApiError(400, "Marca como máximo 92 días de una vez", "RANGE");
  }
  const today = todayInBusinessZone();
  const earliest = addCalendarDays(today, -30);
  const latest = addCalendarDays(today, 730);
  if (dates.some((date) => date < earliest || date > latest)) {
    throw new ApiError(400, "La fecha tiene que estar entre el último mes y los próximos dos años", "RANGE");
  }
  const note = input.note?.trim() ? input.note.trim() : null;
  await db(() =>
    prisma.$transaction(
      dates.map((date) =>
        prisma.closure.upsert({
          where: { tenantId_date: { tenantId: tenant.id, date } },
          create: { tenantId: tenant.id, date, kind: input.kind, note },
          update: { kind: input.kind, note },
        }),
      ),
    ),
  );
  return listClosures(slug, request);
}

export async function removeClosures(slug: string, request: Request, input: DeleteClosuresInput): Promise<ClosureDto[]> {
  const tenant = await requireTenantAdmin(slug, request);
  await db(() =>
    prisma.closure.deleteMany({
      where: { tenantId: tenant.id, date: { in: input.dates } },
    }),
  );
  return listClosures(slug, request);
}
