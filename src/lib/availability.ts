import type { Prisma, PrismaClient } from "@prisma/client";
import { ApiError } from "@/server/http";
import { db, prisma } from "@/server/prisma";
import { acceptedDuration } from "@/lib/service-duration";
import { offeredSlotLabels, type BusyWindow } from "@/lib/slots";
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
    select: { minNoticeMinutes: true, bookingWindowDays: true, slotIntervalMinutes: true },
  });
  return tenant ?? { minNoticeMinutes: 0, bookingWindowDays: 90, slotIntervalMinutes: 30 };
}

export async function slotsForDay(
  tenantId: string,
  serviceId: string,
  date: string,
  durationMinutes?: number,
): Promise<SlotDay> {
  const closure = await closureOnDate(tenantId, date);
  if (closure) return { slots: [], closure, unavailable: closure, bookingWindowDays: null };
  const rules = await bookingRules(prisma, tenantId);
  if (isDateInput(date) && date > addCalendarDays(todayInBusinessZone(), rules.bookingWindowDays)) {
    return { slots: [], closure: null, unavailable: "WINDOW", bookingWindowDays: rules.bookingWindowDays };
  }
  const slots = await getAvailableSlots(tenantId, serviceId, date, durationMinutes);
  return { slots, closure: null, unavailable: null, bookingWindowDays: null };
}

export async function getAvailableSlots(
  tenantId: string,
  serviceId: string,
  date: string,
  durationMinutes?: number,
): Promise<string[]> {
  if (!isDateInput(date)) {
    throw new ApiError(400, "La fecha tiene que ser YYYY-MM-DD", "INVALID_DATE");
  }
  return db(() => listOfferedSlots(prisma, tenantId, serviceId, date, Date.now(), durationMinutes));
}

export async function listOfferedSlots(
  client: SlotDb,
  tenantId: string,
  serviceId: string,
  date: string,
  now = Date.now(),
  durationMinutes?: number,
): Promise<string[]> {
  if (!isDateInput(date)) return [];
  if (await client.closure.findUnique({ where: { tenantId_date: { tenantId, date } }, select: { kind: true } })) {
    return [];
  }
  const rules = await bookingRules(client, tenantId);
  if (date > addCalendarDays(todayInBusinessZone(new Date(now)), rules.bookingWindowDays)) return [];

  const service = await client.service.findFirst({
    where: { id: serviceId, tenantId, isActive: true },
  });
  if (!service) throw new ApiError(404, "El servicio no está disponible", "NOT_FOUND");

  const hours = await client.availability.findMany({
    where: { tenantId, dayOfWeek: weekdayIndex(date) },
    orderBy: { startTime: "asc" },
  });
  if (hours.length === 0) return [];

  const dayStart = zonedDateTime(date, "00:00");
  const dayEnd = zonedDateTime(date, "23:59");
  const bookings = await client.booking.findMany({
    where: {
      tenantId,
      status: { in: ["PENDING", "CONFIRMED"] },
      startsAt: { lt: dayEnd },
      endsAt: { gt: dayStart },
    },
    select: { startsAt: true, endsAt: true },
  });
  const blocks = await client.timeBlock.findMany({ where: { tenantId, date } });

  const busy: BusyWindow[] = [];
  for (const booking of bookings) {
    const window = windowOnDate(date, booking.startsAt, booking.endsAt);
    if (window) busy.push(window);
  }
  for (const block of blocks) {
    busy.push({ start: minutesFromTime(block.startTime), end: minutesFromTime(block.endTime) });
  }

  const minutes = acceptedDuration(service, durationMinutes, false);
  if (minutes == null) throw new ApiError(400, "Elige una duración de la lista", "INVALID_DURATION");
  const labels = offeredSlotLabels(hours, minutes, rules.slotIntervalMinutes, busy);
  const limit = now + rules.minNoticeMinutes * 60_000;
  return labels.filter((slot) => zonedDateTime(date, slot).getTime() > limit);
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

