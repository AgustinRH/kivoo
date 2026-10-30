import { sessionPriceCents } from "@/lib/service-duration";
import { db, prisma } from "@/server/prisma";
import { requireTenantAdmin } from "@/server/tenants";
import { addCalendarDays, madridDate, minutesFromTime, todayInBusinessZone, weekdayIndex, zonedDateTime } from "@/lib/time";

function monthBounds(today: string) {
  const start = `${today.slice(0, 7)}-01`;
  const [year, month] = today.split("-").map(Number);
  const nextMonth = month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, "0")}-01`;
  return { start, end: addCalendarDays(nextMonth, -1), nextMonth };
}

function overlapMinutes(start: number, end: number, from: number, to: number) {
  return Math.max(0, Math.min(end, to) - Math.max(start, from));
}

export async function tenantSummary(slug: string, request: Request) {
  const tenant = await requireTenantAdmin(slug, request);
  const today = todayInBusinessZone();
  const { start, end, nextMonth } = monthBounds(today);
  const rangeStart = zonedDateTime(start, "00:00");
  const rangeEnd = zonedDateTime(nextMonth, "00:00");

  const now = new Date();
  const [hours, closures, blocks, bookings, nextBooking] = await db(() =>
    Promise.all([
      prisma.availability.findMany({ where: { tenantId: tenant.id } }),
      prisma.closure.findMany({
        where: { tenantId: tenant.id, date: { gte: start, lte: end } },
        select: { date: true },
      }),
      prisma.timeBlock.findMany({
        where: { tenantId: tenant.id, date: { gte: start, lte: end } },
      }),
      prisma.booking.findMany({
        where: {
          tenantId: tenant.id,
          status: { in: ["PENDING", "CONFIRMED", "COMPLETED"] },
          startsAt: { gte: rangeStart, lt: rangeEnd },
        },
        include: { service: { select: { priceCents: true, currency: true, durationMode: true, durationMinutes: true, durationMinMinutes: true } } },
      }),
      prisma.booking.findFirst({
        where: {
          tenantId: tenant.id,
          status: { in: ["PENDING", "CONFIRMED"] },
          endsAt: { gt: now },
        },
        orderBy: { startsAt: "asc" },
        select: {
          id: true,
          customerName: true,
          startsAt: true,
          endsAt: true,
          service: { select: { name: true } },
          staff: { select: { name: true } },
        },
      }),
    ]),
  );

  const closed = new Set(closures.map((row) => row.date));
  const hoursByDay = new Map<number, { start: number; end: number }[]>();
  for (const row of hours) {
    const ranges = hoursByDay.get(row.dayOfWeek) ?? [];
    ranges.push({ start: minutesFromTime(row.startTime), end: minutesFromTime(row.endTime) });
    hoursByDay.set(row.dayOfWeek, ranges);
  }
  const blocksByDate = new Map<string, { start: number; end: number }[]>();
  for (const block of blocks) {
    const ranges = blocksByDate.get(block.date) ?? [];
    ranges.push({ start: minutesFromTime(block.startTime), end: minutesFromTime(block.endTime) });
    blocksByDate.set(block.date, ranges);
  }

  let openMinutes = 0;
  for (let date = start; date <= end; date = addCalendarDays(date, 1)) {
    if (closed.has(date)) continue;
    const ranges = hoursByDay.get(weekdayIndex(date)) ?? [];
    let dayMinutes = ranges.reduce((sum, range) => sum + Math.max(0, range.end - range.start), 0);
    for (const block of blocksByDate.get(date) ?? []) {
      for (const range of ranges) {
        dayMinutes -= overlapMinutes(range.start, range.end, block.start, block.end);
      }
    }
    openMinutes += Math.max(0, dayMinutes);
  }

  const bookedMinutes = bookings.reduce(
    (sum, booking) => sum + Math.max(0, Math.round((booking.endsAt.getTime() - booking.startsAt.getTime()) / 60_000)),
    0,
  );
  const monthRevenueCents = bookings.reduce((sum, booking) => {
    const minutes = Math.max(1, Math.round((booking.endsAt.getTime() - booking.startsAt.getTime()) / 60_000));
    return sum + sessionPriceCents(booking.service, minutes);
  }, 0);
  const todayCount = bookings.filter((booking) => madridDate(booking.startsAt) === today).length;

  return {
    todayCount,
    monthRevenueCents,
    currency: bookings[0]?.service.currency ?? "eur",
    occupancyPercent: openMinutes === 0 ? null : Math.round((bookedMinutes / openMinutes) * 1000) / 10,
    next: nextBooking
      ? {
          id: nextBooking.id,
          customerName: nextBooking.customerName,
          serviceName: nextBooking.service.name,
          staffName: nextBooking.staff?.name ?? null,
          startsAt: nextBooking.startsAt.toISOString(),
          endsAt: nextBooking.endsAt.toISOString(),
          inProgress: nextBooking.startsAt.getTime() <= now.getTime(),
        }
      : null,
  };
}
