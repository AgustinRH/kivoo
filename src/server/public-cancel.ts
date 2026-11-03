import { listOfferedSlots, slotOnDate, slotsForDay } from "@/lib/availability";
import { seatedLimit } from "@/lib/plans";
import { addCalendarDays, madridDate, madridTime, todayInBusinessZone } from "@/lib/time";
import { cancelTokenSchema } from "@/lib/validators";
import { availabilityMonth } from "@/server/public-calendar";
import { ApiError } from "@/server/http";
import { db, prisma } from "@/server/prisma";
import { lockTenant } from "@/server/slot-guard";

export type PublicCancelView = {
  tenantName: string;
  serviceName: string;
  staffName: string | null;
  startsAt: string;
  status: string;
  depositStatus: string;
  depositCents: number;
  currency: string;
  canCancel: boolean;
};

function canCancel(status: string, startsAt: Date): boolean {
  return (status === "PENDING" || status === "CONFIRMED") && startsAt.getTime() > Date.now();
}

async function findByToken(token: string) {
  const parsed = cancelTokenSchema.safeParse(token);
  if (!parsed.success) throw new ApiError(404, "No existe esa cita", "NOT_FOUND");
  const booking = await db(() =>
    prisma.booking.findUnique({
      where: { cancelToken: parsed.data },
      include: {
        service: { select: { id: true, name: true, currency: true } },
        staff: { select: { id: true, name: true } },
        tenant: { select: { id: true, name: true, bookingWindowDays: true } },
      },
    }),
  );
  if (!booking) throw new ApiError(404, "No existe esa cita", "NOT_FOUND");
  return booking;
}

export async function viewCancel(token: string): Promise<PublicCancelView> {
  const booking = await findByToken(token);
  return {
    tenantName: booking.tenant.name,
    serviceName: booking.service.name,
    staffName: booking.staff?.name ?? null,
    startsAt: booking.startsAt.toISOString(),
    status: booking.status,
    depositStatus: booking.depositStatus,
    depositCents: booking.depositCents,
    currency: booking.service.currency,
    canCancel: canCancel(booking.status, booking.startsAt),
  };
}

export async function cancelByToken(token: string): Promise<PublicCancelView> {
  const booking = await findByToken(token);
  if (!canCancel(booking.status, booking.startsAt)) {
    throw new ApiError(409, "Esta cita ya no se puede anular", "INVALID_STATUS");
  }
  await db(() =>
    prisma.booking.update({
      where: { id: booking.id },
      data: { status: "CANCELLED" },
    }),
  );
  return viewCancel(token);
}

export async function slotsByToken(token: string, query: { month?: string; date?: string }) {
  const booking = await findByToken(token);
  if (!canCancel(booking.status, booking.startsAt)) {
    throw new ApiError(409, "Esta cita ya no se puede mover", "INVALID_STATUS");
  }
  const minutes = visitMinutes(booking.startsAt, booking.endsAt);
  const staffId = booking.staffId ?? undefined;
  const options = { ignoreBookingId: booking.id, exactDuration: true };
  if (query.month) {
    return availabilityMonth(booking.tenant, query.month, booking.serviceId, minutes, staffId, options);
  }
  if (!query.date) throw new ApiError(400, "Elige un día", "INVALID_DATE");
  return slotsForDay(booking.tenantId, booking.serviceId, query.date, minutes, staffId, options);
}

export async function rescheduleByToken(token: string, input: { date: string; time: string }): Promise<PublicCancelView> {
  const preview = await findByToken(token);
  if (!canCancel(preview.status, preview.startsAt)) {
    throw new ApiError(409, "Esta cita ya no se puede mover", "INVALID_STATUS");
  }
  const today = todayInBusinessZone();
  if (input.date < today) throw new ApiError(400, "Elige hoy o un día posterior", "INVALID_DATE");

  await db(() =>
    prisma.$transaction(async (tx) => {
      await lockTenant(tx, preview.tenantId);
      const current = await tx.booking.findFirst({
        where: { id: preview.id, tenantId: preview.tenantId },
        select: { id: true, status: true, startsAt: true, endsAt: true, serviceId: true, staffId: true },
      });
      if (!current || !canCancel(current.status, current.startsAt)) {
        throw new ApiError(409, "Esta cita ya no se puede mover", "INVALID_STATUS");
      }
      if (madridDate(current.startsAt) === input.date && madridTime(current.startsAt) === input.time) return;

      const shop = await tx.tenant.findUnique({
        where: { id: preview.tenantId },
        select: { teamSize: true, planKey: true, bookingWindowDays: true },
      });
      if (input.date > addCalendarDays(today, shop?.bookingWindowDays ?? 90)) {
        throw new ApiError(400, "Esa fecha queda fuera de los días que el negocio admite", "INVALID_DATE");
      }
      const minutes = visitMinutes(current.startsAt, current.endsAt);
      const seated = await tx.staff.findMany({
        where: { tenantId: preview.tenantId, isActive: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        take: seatedLimit(shop?.teamSize ?? 1, shop?.planKey),
        select: { id: true, services: { where: { serviceId: current.serviceId }, select: { serviceId: true } } },
      });
      const people = seated.filter((person) => person.services.length > 0);
      const staffId = current.staffId ?? (people.length === 1 ? people[0].id : null);
      if (!staffId || !people.some((person) => person.id === staffId)) {
        throw new ApiError(409, "El negocio tiene que indicar quién atiende esta cita", "STAFF_REQUIRED");
      }

      const offered = await listOfferedSlots(tx, preview.tenantId, current.serviceId, input.date, Date.now(), minutes, {
        staffId,
        ignoreBookingId: current.id,
        exactDuration: true,
      });
      if (!offered.includes(input.time)) {
        const open = await listOfferedSlots(tx, preview.tenantId, current.serviceId, input.date, Date.now(), minutes, {
          staffId,
          ignoreBookings: true,
          exactDuration: true,
        });
        if (open.includes(input.time)) throw new ApiError(409, "A esa hora ya hay alguien en la lista", "SLOT_TAKEN");
        throw new ApiError(400, "Esa hora queda fuera del horario", "INVALID_TIME");
      }

      const { startsAt, endsAt } = slotOnDate(input.date, input.time, minutes);
      const overlap = await tx.booking.findFirst({
        where: {
          id: { not: current.id },
          tenantId: preview.tenantId,
          status: { in: ["PENDING", "CONFIRMED"] },
          startsAt: { lt: endsAt },
          endsAt: { gt: startsAt },
          OR: [{ staffId }, { staffId: null }],
        },
        select: { id: true },
      });
      if (overlap) throw new ApiError(409, "A esa hora ya hay alguien en la lista", "SLOT_TAKEN");
      await tx.booking.update({
        where: { id: current.id },
        data: { startsAt, endsAt, staffId },
      });
    }),
  );
  return viewCancel(token);
}

function visitMinutes(startsAt: Date, endsAt: Date): number {
  const minutes = Math.round((endsAt.getTime() - startsAt.getTime()) / 60_000);
  if (minutes < 5 || minutes > 480) throw new ApiError(400, "La duración de la cita no se puede mover", "INVALID_DURATION");
  return minutes;
}
