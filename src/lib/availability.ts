import type { Prisma, PrismaClient } from "@prisma/client";
import { seatedLimit } from "@/lib/plans";
import { ApiError } from "@/server/http";
import { db, prisma } from "@/server/prisma";
import { acceptedDuration } from "@/lib/service-duration";
import { intersectHourRanges, offeredSlotLabels, type BusyWindow } from "@/lib/slots";
import {
  addCalendarDays,
  isDateInput,
  madridDate,
  madridTime,
  minutesFromTime,
  todayInBusinessZone,
  weekdayIndex,
  zonedDateTime,
} from "@/lib/time";

type SlotDb = PrismaClient | Prisma.TransactionClient;

export type SlotDay = {
  slots: string[];
  closure: "CLOSED" | "VACATION" | null;
  unavailable: "CLOSED" | "VACATION" | "WINDOW" | null;
  bookingWindowDays: number | null;
};

export async function closureOnDate(tenantId: string, date: string): Promise<"CLOSED" | "VACATION" | null> {
  if (!isDateInput(date)) return null;
  const closure = await db(() =>
    prisma.closure.findUnique({
      where: { tenantId_date: { tenantId, date } },
      select: { kind: true },
    }),
  );
  return closure?.kind ?? null;
}

async function bookingRules(client: SlotDb, tenantId: string) {
  const tenant = await client.tenant.findUnique({
    where: { id: tenantId },
    select: { minNoticeMinutes: true, bookingWindowDays: true, slotIntervalMinutes: true, breakMinutes: true, teamSize: true, planKey: true },
  });
  return tenant ?? { minNoticeMinutes: 0, bookingWindowDays: 90, slotIntervalMinutes: 30, breakMinutes: 0, teamSize: 1, planKey: "esencial" };
}

export async function slotsForDay(
  tenantId: string,
  serviceId: string,
  date: string,
  durationMinutes?: number,
  staffId?: string | null,
  options: Pick<SlotOptions, "skipNotice" | "skipWindow" | "ignoreBookingId" | "exactDuration"> = {},
): Promise<SlotDay> {
  const closure = await closureOnDate(tenantId, date);
  if (closure) return { slots: [], closure, unavailable: closure, bookingWindowDays: null };
  const rules = await bookingRules(prisma, tenantId);
  const horizon = options.skipWindow ? 365 : rules.bookingWindowDays;
  if (isDateInput(date) && date > addCalendarDays(todayInBusinessZone(), horizon)) {
    return { slots: [], closure: null, unavailable: "WINDOW", bookingWindowDays: horizon };
  }
  const slots = await getAvailableSlots(tenantId, serviceId, date, durationMinutes, staffId, options);
  return { slots, closure: null, unavailable: null, bookingWindowDays: null };
}

export async function getAvailableSlots(
  tenantId: string,
  serviceId: string,
  date: string,
  durationMinutes?: number,
  staffId?: string | null,
  options: Pick<SlotOptions, "skipNotice" | "skipWindow" | "ignoreBookingId" | "exactDuration"> = {},
): Promise<string[]> {
  if (!isDateInput(date)) {
    throw new ApiError(400, "La fecha tiene que ser YYYY-MM-DD", "INVALID_DATE");
  }
  return db(() => listOfferedSlots(prisma, tenantId, serviceId, date, Date.now(), durationMinutes, { ...options, staffId }));
}

type SlotOptions = {
  staffId?: string | null;
  ignoreBookings?: boolean;
  ignoreBookingId?: string;
  exactDuration?: boolean;
  skipNotice?: boolean;
  skipWindow?: boolean;
};

export async function listOfferedSlots(
  client: SlotDb,
  tenantId: string,
  serviceId: string,
  date: string,
  now = Date.now(),
  durationMinutes?: number,
  options: SlotOptions = {},
): Promise<string[]> {
  if (!isDateInput(date)) return [];
  if (await client.closure.findUnique({ where: { tenantId_date: { tenantId, date } }, select: { kind: true } })) {
    return [];
  }
  const rules = await bookingRules(client, tenantId);
  if (!options.skipWindow && date > addCalendarDays(todayInBusinessZone(new Date(now)), rules.bookingWindowDays)) return [];

  const service = await client.service.findFirst({
    where: { id: serviceId, tenantId, ...(options.exactDuration ? {} : { isActive: true }) },
  });
  if (!service) throw new ApiError(404, "El servicio no está disponible", "NOT_FOUND");

  const hours = await client.availability.findMany({
    where: { tenantId, dayOfWeek: weekdayIndex(date) },
    orderBy: { startTime: "asc" },
  });
  if (hours.length === 0) return [];

  const minutes = options.exactDuration ? durationMinutes : acceptedDuration(service, durationMinutes, false);
  if (minutes == null || !Number.isInteger(minutes) || minutes < 5 || minutes > 480) {
    throw new ApiError(400, "Elige una duración de la lista", "INVALID_DURATION");
  }
  const limit = now + (options.skipNotice ? 0 : rules.minNoticeMinutes) * 60_000;
  const blocks = await client.timeBlock.findMany({ where: { tenantId, date } });
  const pauses = await client.weeklyPause.findMany({
    where: { tenantId, dayOfWeek: weekdayIndex(date) },
    select: { startTime: true, endTime: true },
  });
  const shopBlocks: BusyWindow[] = [
    ...blocks.map((block) => ({
      start: minutesFromTime(block.startTime),
      end: minutesFromTime(block.endTime),
    })),
    ...pauses.map((pause) => ({
      start: minutesFromTime(pause.startTime),
      end: minutesFromTime(pause.endTime),
    })),
  ];

  const people = await client.staff.findMany({
    where: { tenantId, isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    take: seatedLimit(rules.teamSize, rules.planKey),
    select: {
      id: true,
      hours: { where: { dayOfWeek: weekdayIndex(date) }, select: { startTime: true, endTime: true } },
      services: { where: { serviceId }, select: { serviceId: true } },
      absences: { where: { date }, select: { startTime: true, endTime: true } },
    },
  });

  const dayStart = zonedDateTime(date, "00:00");
  const dayEnd = zonedDateTime(date, "23:59");
  const bookings = options.ignoreBookings
    ? []
    : await client.booking.findMany({
        where: {
          tenantId,
          status: { in: ["PENDING", "CONFIRMED"] },
          startsAt: { lt: dayEnd },
          endsAt: { gt: dayStart },
          ...(options.ignoreBookingId ? { id: { not: options.ignoreBookingId } } : {}),
        },
        select: { startsAt: true, endsAt: true, staffId: true },
      });

  if (people.length === 0) return [];

  const eligible = people.filter((person) => person.services.length > 0 && (!options.staffId || person.id === options.staffId));
  const labels = new Set<string>();
  for (const person of eligible) {
    if (person.absences.some((absence) => !absence.startTime || !absence.endTime)) continue;
    const ranges = intersectHourRanges(hours, person.hours);
    const busy = [...shopBlocks];
    for (const absence of person.absences) {
      if (absence.startTime && absence.endTime) {
        busy.push({ start: minutesFromTime(absence.startTime), end: minutesFromTime(absence.endTime) });
      }
    }
    for (const booking of bookings) {
      if (booking.staffId && booking.staffId !== person.id) continue;
      const window = windowOnDate(date, booking.startsAt, booking.endsAt);
      if (window) busy.push({ start: window.start, end: Math.min(window.end + rules.breakMinutes, 24 * 60) });
    }
    for (const slot of offeredSlotLabels(ranges, minutes, rules.slotIntervalMinutes, busy)) {
      if (zonedDateTime(date, slot).getTime() > limit) labels.add(slot);
    }
  }
  return [...labels].sort();
}

export function windowOnDate(date: string, startsAt: Date, endsAt: Date): BusyWindow | null {
  const startDay = madridDate(startsAt);
  const endDay = madridDate(endsAt);
  if (endDay < date || startDay > date) return null;
  const start = startDay < date ? 0 : minutesFromTime(madridTime(startsAt));
  const end = endDay > date ? 24 * 60 : minutesFromTime(madridTime(endsAt));
  if (end <= start) return null;
  return { start, end };
}

export function slotOnDate(date: string, time: string, durationMinutes: number): { startsAt: Date; endsAt: Date } {
  const startsAt = zonedDateTime(date, time);
  return { startsAt, endsAt: new Date(startsAt.getTime() + durationMinutes * 60_000) };
}

