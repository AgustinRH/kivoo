import { listOfferedSlots } from "@/lib/availability";
import { acceptedDuration } from "@/lib/service-duration";
import { addCalendarDays, todayInBusinessZone, weekdayIndex } from "@/lib/time";
import { ApiError } from "@/server/http";
import { db, prisma } from "@/server/prisma";
import { assertListed, requireTenant } from "@/server/tenants";

const MONTH = /^\d{4}-\d{2}$/;

export type PublicDayState = "open" | "closed" | "vacation" | "past" | "window" | "free" | "booked";

export async function publicMonth(slug: string, month: string, serviceId?: string, durationMinutes?: number, staffId?: string | null) {
  const tenant = await requireTenant(slug);
  assertListed(tenant);
  return availabilityMonth(tenant, month, serviceId, durationMinutes, staffId);
}

export async function availabilityMonth(
  tenant: { id: string; bookingWindowDays: number },
  month: string,
  serviceId?: string,
  durationMinutes?: number,
  staffId?: string | null,
  options: { skipNotice?: boolean; skipWindow?: boolean; ignoreBookingId?: string; exactDuration?: boolean } = {},
) {
  if (!MONTH.test(month)) throw new ApiError(400, "El mes tiene que ser YYYY-MM", "INVALID_DATE");
  const today = todayInBusinessZone();
  const lastBookable = addCalendarDays(today, options.skipWindow ? 365 : tenant.bookingWindowDays);
  const start = `${month}-01`;
  const [year, monthNumber] = month.split("-").map(Number);
  const nextMonth = monthNumber === 12 ? `${year + 1}-01-01` : `${year}-${String(monthNumber + 1).padStart(2, "0")}-01`;
  const end = addCalendarDays(nextMonth, -1);

  const [hours, closures] = await db(() =>
    Promise.all([
      prisma.availability.findMany({
        where: { tenantId: tenant.id },
        select: { dayOfWeek: true },
      }),
      prisma.closure.findMany({
        where: { tenantId: tenant.id, date: { gte: start, lte: end } },
        select: { date: true, kind: true },
      }),
    ]),
  );
  const openWeekdays = new Set(hours.map((row) => row.dayOfWeek));
  const closureByDate = new Map(closures.map((row) => [row.date, row.kind]));
  const days: { date: string; state: PublicDayState }[] = [];
  for (let date = start; date <= end; date = addCalendarDays(date, 1)) {
    const closure = closureByDate.get(date);
    let state: PublicDayState = "open";
    if (date < today) state = "past";
    else if (date > lastBookable) state = "window";
    else if (closure === "VACATION") state = "vacation";
    else if (closure === "CLOSED" || !openWeekdays.has(weekdayIndex(date))) state = "closed";
    days.push({ date, state });
  }
  if (serviceId) await markOpenDays(tenant.id, serviceId, durationMinutes, staffId, days, options);
  return { days };
}

async function markOpenDays(
  tenantId: string,
  serviceId: string,
  durationMinutes: number | undefined,
  staffId: string | null | undefined,
  days: { date: string; state: PublicDayState }[],
  options: { skipNotice?: boolean; skipWindow?: boolean; ignoreBookingId?: string; exactDuration?: boolean } = {},
) {
  const service = await db(() =>
    prisma.service.findFirst({
      where: { id: serviceId, tenantId, ...(options.exactDuration ? {} : { isActive: true }) },
    }),
  );
  if (!service) throw new ApiError(404, "El servicio no está disponible", "NOT_FOUND");
  const minutes = options.exactDuration ? durationMinutes : acceptedDuration(service, durationMinutes, false);
  if (minutes == null || !Number.isInteger(minutes) || minutes < 5 || minutes > 480) {
    throw new ApiError(400, "Elige una duración de la lista", "INVALID_DURATION");
  }

  const openDays = days.filter((day) => day.state === "open");
  const now = Date.now();
  for (const day of openDays) {
    const free = await listOfferedSlots(prisma, tenantId, serviceId, day.date, now, minutes, { staffId, ...options });
    if (free.length > 0) {
      day.state = "free";
      continue;
    }
    const beforeBookings = await listOfferedSlots(prisma, tenantId, serviceId, day.date, now, minutes, {
      staffId,
      ignoreBookings: true,
      ...options,
    });
    if (beforeBookings.length > 0) day.state = "booked";
  }
}
