import { ApiError } from "@/server/http";
import { db, prisma } from "@/server/prisma";
import {
  isDateInput,
  madridDate,
  minutesFromTime,
  timeFromMinutes,
  weekdayIndex,
  zonedDateTime,
} from "@/lib/time";

export async function getAvailableSlots(
  tenantId: string,
  serviceId: string,
  date: string,
): Promise<string[]> {
  if (!isDateInput(date)) {
    throw new ApiError(400, "La fecha tiene que ser YYYY-MM-DD", "INVALID_DATE");
  }

  const service = await db(() =>
    prisma.service.findFirst({
      where: { id: serviceId, tenantId, isActive: true },
    }),
  );
  if (!service) throw new ApiError(404, "El servicio no está disponible", "NOT_FOUND");

  const hours = await db(() =>
    prisma.availability.findUnique({
      where: { tenantId_dayOfWeek: { tenantId, dayOfWeek: weekdayIndex(date) } },
    }),
  );
  if (!hours) return [];

  const open = minutesFromTime(hours.startTime);
  const close = minutesFromTime(hours.endTime);
  const candidates: string[] = [];
  for (let cursor = open; cursor + service.durationMinutes <= close; cursor += service.durationMinutes) {
    candidates.push(timeFromMinutes(cursor));
  }
  if (candidates.length === 0) return [];

  const dayStart = zonedDateTime(date, "00:00");
  const dayEnd = zonedDateTime(date, "23:59");
  const bookings = await db(() =>
    prisma.booking.findMany({
      where: {
        serviceId: service.id,
        status: { in: ["PENDING", "CONFIRMED"] },
        startsAt: { lt: dayEnd },
        endsAt: { gt: dayStart },
      },
      select: { startsAt: true, endsAt: true },
    }),
  );

  const now = Date.now();
  return candidates.filter((slot) => {
    const startsAt = zonedDateTime(date, slot);
    const endsAt = new Date(startsAt.getTime() + service.durationMinutes * 60_000);
    if (startsAt.getTime() <= now) return false;
    return !bookings.some((booking) => startsAt < booking.endsAt && endsAt > booking.startsAt);
  });
}

export function slotOnDate(date: string, time: string, durationMinutes: number): { startsAt: Date; endsAt: Date } {
  const startsAt = zonedDateTime(date, time);
  return { startsAt, endsAt: new Date(startsAt.getTime() + durationMinutes * 60_000) };
}

export function todayInBusinessZone(): string {
  return madridDate(new Date());
}
