import { windowOnDate } from "@/lib/availability";
import { acceptedDuration } from "@/lib/service-duration";
import { offeredSlotLabels, type BusyWindow } from "@/lib/slots";
import { addCalendarDays, minutesFromTime, todayInBusinessZone, weekdayIndex, zonedDateTime } from "@/lib/time";
import { ApiError } from "@/server/http";
import { db, prisma } from "@/server/prisma";
import { requireTenant } from "@/server/tenants";

const MONTH = /^\d{4}-\d{2}$/;

export type PublicDayState = "open" | "closed" | "vacation" | "past" | "window" | "free" | "booked";

export async function publicMonth(slug: string, month: string, serviceId?: string, durationMinutes?: number) {
  if (!MONTH.test(month)) throw new ApiError(400, "El mes tiene que ser YYYY-MM", "INVALID_DATE");
  const tenant = await requireTenant(slug);
  const today = todayInBusinessZone();
  const lastBookable = addCalendarDays(today, tenant.bookingWindowDays);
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
  if (serviceId) await markOpenDays(tenant.id, serviceId, durationMinutes, tenant.minNoticeMinutes, tenant.slotIntervalMinutes, days);
  return { days };
}

async function markOpenDays(
  tenantId: string,
  serviceId: string,
  durationMinutes: number | undefined,
  minNoticeMinutes: number,
  slotIntervalMinutes: number,
  days: { date: string; state: PublicDayState }[],
) {
  const service = await db(() =>
    prisma.service.findFirst({
      where: { id: serviceId, tenantId, isActive: true },
    }),
  );
  if (!service) throw new ApiError(404, "El servicio no está disponible", "NOT_FOUND");
  const minutes = acceptedDuration(service, durationMinutes, false);
  if (minutes == null) throw new ApiError(400, "Elige una duración de la lista", "INVALID_DURATION");

  const openDays = days.filter((day) => day.state === "open");
  if (openDays.length === 0) return;
  const start = openDays[0].date;
  const end = openDays[openDays.length - 1].date;
  const [ranges, blocks, bookings] = await db(() =>
    Promise.all([
      prisma.availability.findMany({
        where: { tenantId },
        select: { dayOfWeek: true, startTime: true, endTime: true },
      }),
      prisma.timeBlock.findMany({
        where: { tenantId, date: { gte: start, lte: end } },
        select: { date: true, startTime: true, endTime: true },
      }),
      prisma.booking.findMany({
        where: {
          tenantId,
          status: { in: ["PENDING", "CONFIRMED"] },
          startsAt: { lt: zonedDateTime(end, "23:59") },
          endsAt: { gt: zonedDateTime(start, "00:00") },
        },
        select: { startsAt: true, endsAt: true },
      }),
    ]),
  );

  const hoursByDay = new Map<number, { startTime: string; endTime: string }[]>();
  for (const range of ranges) {
    const list = hoursByDay.get(range.dayOfWeek) ?? [];
    list.push({ startTime: range.startTime, endTime: range.endTime });
    hoursByDay.set(range.dayOfWeek, list);
  }
  const blocksByDate = new Map<string, BusyWindow[]>();
  for (const block of blocks) {
    const list = blocksByDate.get(block.date) ?? [];
    list.push({ start: minutesFromTime(block.startTime), end: minutesFromTime(block.endTime) });
    blocksByDate.set(block.date, list);
  }

  const now = Date.now();
  const limit = now + minNoticeMinutes * 60_000;
  for (const day of openDays) {
    const hours = hoursByDay.get(weekdayIndex(day.date)) ?? [];
    const blocked = blocksByDate.get(day.date) ?? [];
    const reserved: BusyWindow[] = [];
    for (const booking of bookings) {
      const window = windowOnDate(day.date, booking.startsAt, booking.endsAt);
      if (window) reserved.push(window);
    }
    const stillFree = bookableLabels(day.date, hours, minutes, slotIntervalMinutes, [...blocked, ...reserved], limit);
    if (stillFree.length > 0) {
      day.state = "free";
      continue;
    }
    const beforeBookings = bookableLabels(day.date, hours, minutes, slotIntervalMinutes, blocked, limit);
    if (beforeBookings.length > 0) day.state = "booked";
  }
}

function bookableLabels(
  date: string,
  hours: { startTime: string; endTime: string }[],
  durationMinutes: number,
  intervalMinutes: number,
  busy: BusyWindow[],
  limit: number,
): string[] {
  return offeredSlotLabels(hours, durationMinutes, intervalMinutes, busy).filter((slot) => zonedDateTime(date, slot).getTime() > limit);
}
