import { Prisma } from "@prisma/client";
import { randomBytes } from "node:crypto";
import { ApiError } from "@/server/http";
import { toBookingDto, toBookingReceipt } from "@/server/mappers";
import { db, prisma } from "@/server/prisma";
import { getStripe } from "@/server/stripe";
import { assertListed, assertSubscriptionActive, monthStart, requireTenant, requireTenantAdmin } from "@/server/tenants";
import { getAvailableSlots, listOfferedSlots, slotOnDate } from "@/lib/availability";
import { claimOfferedSlot, lockTenant } from "@/server/slot-guard";
import { bookingClient } from "@/server/account";
import { requireBookingDuration } from "@/server/service-duration";
import { seatedLimit } from "@/lib/plans";
import { addCalendarDays, madridDate, madridTime, minutesFromTime, todayInBusinessZone, weekdayIndex } from "@/lib/time";
import { parseCustomFields, type CreateBookingInput, type WalkInBookingInput } from "@/lib/validators";

export async function listBookings(slug: string, request: Request) {
  const tenant = await requireTenantAdmin(slug, request);
  const url = new URL(request.url);
  const status = url.searchParams.get("status");
  const date = url.searchParams.get("date");
  const q = (url.searchParams.get("q") ?? "").trim();
  const searching = q.length >= 2;
  const digits = q.replace(/\D/g, "");
  const allowed = ["PENDING", "CONFIRMED", "CANCELLED", "COMPLETED", "NO_SHOW"];
  await db(() => attachSoleStaff(tenant.id, tenant.teamSize, tenant.planKey));
  const bookings = await db(() =>
    prisma.booking.findMany({
      where: {
        tenantId: tenant.id,
        ...(status && allowed.includes(status) ? { status: status as "PENDING" } : {}),
        ...(searching
          ? {
              OR: [
                { customerName: { contains: q, mode: "insensitive" } },
                { customerPhone: { contains: q, mode: "insensitive" } },
                ...(digits.length >= 3 ? [{ customerPhone: { contains: digits } }] : []),
              ],
            }
          : {}),
        ...(!searching && date && /^\d{4}-\d{2}-\d{2}$/.test(date)
          ? {
              startsAt: {
                gte: new Date(`${date}T00:00:00.000Z`),
                lt: new Date(Date.parse(`${date}T00:00:00.000Z`) + 48 * 60 * 60 * 1000),
              },
            }
          : {}),
      },
      include: { service: { select: { name: true, currency: true, priceCents: true, durationMode: true, durationMinutes: true, durationMinMinutes: true } }, staff: { select: { name: true } } },
      orderBy: { startsAt: searching || !date ? "desc" : "asc" },
      ...(searching ? { take: 40 } : {}),
    }),
  );
  const filtered = !searching && date
    ? bookings.filter((booking) => madridDate(booking.startsAt) === date)
    : bookings;
  return filtered.map(toBookingDto);
}

export function newCancelToken(): string {
  return randomBytes(18).toString("base64url");
}

export async function getBookingReceipt(slug: string, bookingId: string) {
  const tenant = await requireTenant(slug);
  const booking = await db(() =>
    prisma.booking.findFirst({
      where: { id: bookingId, tenantId: tenant.id },
      include: {
        service: { select: { name: true, currency: true, priceCents: true, durationMode: true, durationMinutes: true, durationMinMinutes: true } },
        staff: { select: { name: true } },
        tenant: { select: { name: true } },
      },
    }),
  );
  if (!booking) throw new ApiError(404, "No existe esa reserva", "NOT_FOUND");
  return toBookingReceipt(booking);
}

export async function createBooking(slug: string, input: CreateBookingInput) {
  const account = await bookingClient();
  if (!account) throw new ApiError(401, "Entra con tu cuenta de cliente para reservar", "UNAUTHORIZED");
  const tenant = await requireTenant(slug);
  assertListed(tenant);
  assertSubscriptionActive(tenant);
  const customFields = parseCustomFields(tenant.niche, input.customFields);
  const startsAt = new Date(input.startsAt);
  if (startsAt.getTime() < Date.now() - 60_000) {
    throw new ApiError(400, "La reserva tiene que ser en el futuro", "INVALID_DATE");
  }
  const preview = await db(() =>
    prisma.service.findFirst({ where: { id: input.serviceId, tenantId: tenant.id, isActive: true } }),
  );
  if (!preview) throw new ApiError(404, "El servicio no está disponible", "NOT_FOUND");
  const minutes = requireBookingDuration(preview, input.durationMinutes, false);
  const openSlots = await getAvailableSlots(tenant.id, input.serviceId, madridDate(startsAt), minutes, input.staffId);
  if (!openSlots.includes(madridTime(startsAt))) {
    throw new ApiError(409, "Ese horario no está disponible", "SLOT_UNAVAILABLE");
  }

  const booking = await db(() =>
    prisma.$transaction(async (tx) => {
      const service = await tx.service.findFirst({
        where: { id: input.serviceId, tenantId: tenant.id, isActive: true },
      });
      if (!service) throw new ApiError(404, "El servicio no está disponible", "NOT_FOUND");

      const monthlyBookingCount = await tx.booking.count({
        where: {
          tenantId: tenant.id,
          createdAt: { gte: monthStart() },
          status: { not: "CANCELLED" },
        },
      });
      if (monthlyBookingCount >= tenant.maxBookingsPerMonth) {
        throw new ApiError(403, "Se alcanzó el límite mensual de reservas del plan", "PLAN_LIMIT");
      }

      const minutes = requireBookingDuration(service, input.durationMinutes, false);
      const endsAt = new Date(startsAt.getTime() + minutes * 60_000);
      const staffId = await claimOfferedSlot(tx, tenant.id, service.id, startsAt, minutes, input.staffId);

      const chargeDeposit = tenant.depositsEnabled && service.depositCents > 0;
      return tx.booking.create({
        data: {
          tenantId: tenant.id,
          serviceId: service.id,
          staffId,
          customerName: input.customerName,
          customerEmail: account.email,
          customerPhone: input.customerPhone,
          clientId: account.clientId,
          startsAt,
          endsAt,
          status: chargeDeposit ? "PENDING" : "CONFIRMED",
          customFields: customFields as Prisma.InputJsonValue,
          depositCents: chargeDeposit ? service.depositCents : 0,
          depositStatus: chargeDeposit ? "PENDING" : "NOT_REQUIRED",
          notes: input.notes,
          cancelToken: newCancelToken(),
        },
        include: { service: { select: { name: true, currency: true, priceCents: true, durationMode: true, durationMinutes: true, durationMinMinutes: true } }, staff: { select: { name: true } } },
      });
    }),
  );

  let clientSecret: string | null = null;
  let paymentError: string | null = null;

  if (booking.depositCents > 0) {
    if (!process.env.STRIPE_SECRET_KEY) {
      paymentError =
        "Stripe no está configurado. La reserva queda pendiente hasta que el webhook confirme el anticipo.";
    } else {
      try {
        const stripe = getStripe();
        const intent = await stripe.paymentIntents.create(
          {
            amount: booking.depositCents,
            currency: booking.service.currency.toLowerCase(),
            metadata: { bookingId: booking.id, tenantId: booking.tenantId },
            automatic_payment_methods: { enabled: true },
            description: `Anticipo de ${booking.service.name}`,
          },
          { idempotencyKey: `deposit_${booking.id}` },
        );
        await db(() =>
          prisma.booking.update({
            where: { id: booking.id },
            data: { stripePaymentIntentId: intent.id },
          }),
        );
        clientSecret = intent.client_secret;
      } catch (error) {
        console.error(error);
        paymentError =
          "No se pudo iniciar el cobro. La reserva sigue pendiente y solo se confirmará por el webhook de Stripe.";
      }
    }
  }

  return {
    booking: toBookingReceipt(booking),
    clientSecret,
    paymentError,
  };
}

export async function createWalkIn(slug: string, request: Request, input: WalkInBookingInput) {
  const tenant = await requireTenantAdmin(slug, request);
  assertSubscriptionActive(tenant);
  const today = todayInBusinessZone();
  if (input.date < today) {
    throw new ApiError(400, "Elige hoy o un día posterior", "INVALID_DATE");
  }
  if (input.date > addCalendarDays(today, 365)) {
    throw new ApiError(400, "La fecha queda demasiado lejos", "INVALID_DATE");
  }

  const booking = await db(() =>
    prisma.$transaction(async (tx) => {
      await lockTenant(tx, tenant.id);
      const service = await tx.service.findFirst({
        where: { id: input.serviceId, tenantId: tenant.id, isActive: true },
      });
      if (!service) throw new ApiError(404, "El servicio no está disponible", "NOT_FOUND");

      const monthlyBookingCount = await tx.booking.count({
        where: {
          tenantId: tenant.id,
          createdAt: { gte: monthStart() },
          status: { not: "CANCELLED" },
        },
      });
      if (monthlyBookingCount >= tenant.maxBookingsPerMonth) {
        throw new ApiError(403, "Se alcanzó el límite mensual de reservas del plan", "PLAN_LIMIT");
      }

      const minutes = requireBookingDuration(service, input.durationMinutes, true);
      const { startsAt, endsAt } = slotOnDate(input.date, input.time, minutes);
      const shop = await tx.tenant.findUnique({ where: { id: tenant.id }, select: { teamSize: true, planKey: true } });
      const seated = await tx.staff.findMany({
        where: { tenantId: tenant.id, isActive: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        take: seatedLimit(shop?.teamSize ?? 1, shop?.planKey),
        select: { id: true, services: { where: { serviceId: service.id }, select: { serviceId: true } } },
      });
      const people = seated.filter((person) => person.services.length > 0);
      if (seated.length === 0) {
        throw new ApiError(400, "Da de alta a quien atiende antes de apuntar la cita", "STAFF_REQUIRED");
      }
      if (people.length === 0) {
        throw new ApiError(400, "Nadie del equipo hace este servicio", "STAFF_REQUIRED");
      }
      const staffId = people.length === 1 ? people[0].id : input.staffId;
      if (!staffId || !people.some((person) => person.id === staffId)) {
        throw new ApiError(400, "Elige quién atiende esta cita", "STAFF_REQUIRED");
      }
      const absences = await tx.staffAbsence.findMany({ where: { staffId, date: input.date } });
      const start = minutesFromTime(input.time);
      const end = start + minutes;
      for (const absence of absences) {
        if (!absence.startTime || !absence.endTime) {
          throw new ApiError(409, "Esa persona no trabaja ese día", "STAFF_ABSENT");
        }
        if (start < minutesFromTime(absence.endTime) && end > minutesFromTime(absence.startTime)) {
          throw new ApiError(409, "Esa persona no atiende a esa hora", "STAFF_ABSENT");
        }
      }
      const offered = await listOfferedSlots(tx, tenant.id, service.id, input.date, Date.now(), minutes, {
        staffId,
        skipNotice: true,
        skipWindow: true,
      });
      if (!offered.includes(input.time)) {
        const open = await listOfferedSlots(tx, tenant.id, service.id, input.date, Date.now(), minutes, {
          staffId,
          skipNotice: true,
          skipWindow: true,
          ignoreBookings: true,
        });
        if (open.includes(input.time)) {
          throw new ApiError(409, "A esa hora ya hay alguien en la lista", "SLOT_TAKEN");
        }
        throw new ApiError(400, "Esa hora queda fuera del horario", "INVALID_TIME");
      }
      const overlap = await tx.booking.findFirst({
        where: {
          tenantId: tenant.id,
          status: { in: ["PENDING", "CONFIRMED"] },
          startsAt: { lt: endsAt },
          endsAt: { gt: startsAt },
          ...(staffId ? { OR: [{ staffId }, { staffId: null }] } : {}),
        },
        select: { id: true },
      });
      if (overlap) throw new ApiError(409, "A esa hora ya hay alguien en la lista", "SLOT_TAKEN");

      return tx.booking.create({
        data: {
          tenantId: tenant.id,
          serviceId: service.id,
          staffId,
          customerName: input.customerName,
          customerPhone: input.customerPhone,
          startsAt,
          endsAt,
          status: "CONFIRMED",
          customFields: {},
          depositCents: 0,
          depositStatus: "NOT_REQUIRED",
          notes: input.notes,
          walkIn: true,
          cancelToken: newCancelToken(),
        },
        include: { service: { select: { name: true, currency: true, priceCents: true, durationMode: true, durationMinutes: true, durationMinMinutes: true } }, staff: { select: { name: true } } },
      });
    }),
  );

  return toBookingDto(booking);
}

/** Con una sola persona que hace el servicio, la cita es suya. No hace falta elegirla. */
async function attachSoleStaff(tenantId: string, teamSize: number, planKey: string) {
  const open = await prisma.booking.findMany({
    where: { tenantId, staffId: null, status: { in: ["PENDING", "CONFIRMED"] } },
    select: { id: true, serviceId: true },
  });
  if (open.length === 0) return;
  const seated = await prisma.staff.findMany({
    where: { tenantId, isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    take: seatedLimit(teamSize, planKey),
    select: { id: true, services: { select: { serviceId: true } } },
  });
  for (const booking of open) {
    const people = seated.filter((person) => person.services.some((item) => item.serviceId === booking.serviceId));
    if (people.length !== 1) continue;
    await prisma.booking.update({ where: { id: booking.id }, data: { staffId: people[0].id } });
  }
}

export async function assignBookingStaff(slug: string, bookingId: string, request: Request, staffId: string) {
  const tenant = await requireTenantAdmin(slug, request);
  const booking = await db(() =>
    prisma.$transaction(async (tx) => {
      await lockTenant(tx, tenant.id);
      const current = await tx.booking.findFirst({
        where: { id: bookingId, tenantId: tenant.id },
        include: { service: { select: { name: true, currency: true, priceCents: true, durationMode: true, durationMinutes: true, durationMinMinutes: true } }, staff: { select: { name: true } } },
      });
      if (!current) throw new ApiError(404, "No existe esa reserva", "NOT_FOUND");
      if (current.status !== "PENDING" && current.status !== "CONFIRMED") {
        throw new ApiError(409, "Solo se puede asignar una cita pendiente o confirmada", "INVALID_STATUS");
      }
      if (current.staffId === staffId) return current;

      const shop = await tx.tenant.findUnique({ where: { id: tenant.id }, select: { teamSize: true, planKey: true } });
      const seated = await tx.staff.findMany({
        where: { tenantId: tenant.id, isActive: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        take: seatedLimit(shop?.teamSize ?? 1, shop?.planKey),
        select: { id: true },
      });
      if (!seated.some((person) => person.id === staffId)) {
        throw new ApiError(400, "Elige a alguien del equipo", "STAFF_REQUIRED");
      }
      const offers = await tx.staffService.findFirst({ where: { staffId, serviceId: current.serviceId }, select: { staffId: true } });
      if (!offers) throw new ApiError(400, "Esa persona no hace este servicio", "STAFF_REQUIRED");

      const date = madridDate(current.startsAt);
      const start = minutesFromTime(madridTime(current.startsAt));
      const end = madridDate(current.endsAt) === date ? minutesFromTime(madridTime(current.endsAt)) : 24 * 60;
      const hours = await tx.staffHour.findMany({ where: { staffId, dayOfWeek: weekdayIndex(date) } });
      const covers = hours.some((hour) => minutesFromTime(hour.startTime) <= start && minutesFromTime(hour.endTime) >= end);
      if (!covers) throw new ApiError(409, "Esa persona no atiende a esa hora", "STAFF_ABSENT");

      const absences = await tx.staffAbsence.findMany({ where: { staffId, date } });
      for (const absence of absences) {
        if (!absence.startTime || !absence.endTime) {
          throw new ApiError(409, "Esa persona no trabaja ese día", "STAFF_ABSENT");
        }
        if (start < minutesFromTime(absence.endTime) && end > minutesFromTime(absence.startTime)) {
          throw new ApiError(409, "Esa persona no atiende a esa hora", "STAFF_ABSENT");
        }
      }

      const overlap = await tx.booking.findFirst({
        where: {
          id: { not: current.id },
          tenantId: tenant.id,
          status: { in: ["PENDING", "CONFIRMED"] },
          startsAt: { lt: current.endsAt },
          endsAt: { gt: current.startsAt },
          OR: [{ staffId }, { staffId: null }],
        },
        select: { id: true },
      });
      if (overlap) throw new ApiError(409, "Esa persona ya tiene una cita a esa hora", "SLOT_TAKEN");

      return tx.booking.update({
        where: { id: current.id },
        data: { staffId },
        include: { service: { select: { name: true, currency: true, priceCents: true, durationMode: true, durationMinutes: true, durationMinMinutes: true } }, staff: { select: { name: true } } },
      });
    }),
  );
  return toBookingDto(booking);
}

export async function rescheduleBooking(
  slug: string,
  bookingId: string,
  request: Request,
  input: { date: string; time: string },
) {
  const tenant = await requireTenantAdmin(slug, request);
  const today = todayInBusinessZone();
  if (input.date < today) throw new ApiError(400, "Elige hoy o un día posterior", "INVALID_DATE");
  if (input.date > addCalendarDays(today, 365)) throw new ApiError(400, "La fecha queda demasiado lejos", "INVALID_DATE");

  const booking = await db(() =>
    prisma.$transaction(async (tx) => {
      await lockTenant(tx, tenant.id);
      const current = await tx.booking.findFirst({
        where: { id: bookingId, tenantId: tenant.id },
        include: bookingInclude,
      });
      if (!current) throw new ApiError(404, "No existe esa reserva", "NOT_FOUND");
      if (current.status !== "PENDING" && current.status !== "CONFIRMED") {
        throw new ApiError(409, "Solo se puede mover una cita pendiente o confirmada", "INVALID_STATUS");
      }
      if (madridDate(current.startsAt) === input.date && madridTime(current.startsAt) === input.time) return current;

      const minutes = Math.round((current.endsAt.getTime() - current.startsAt.getTime()) / 60_000);
      if (minutes < 5 || minutes > 480) throw new ApiError(400, "La duración de la cita no se puede mover", "INVALID_DURATION");

      const shop = await tx.tenant.findUnique({ where: { id: tenant.id }, select: { teamSize: true, planKey: true } });
      const seated = await tx.staff.findMany({
        where: { tenantId: tenant.id, isActive: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        take: seatedLimit(shop?.teamSize ?? 1, shop?.planKey),
        select: { id: true, services: { where: { serviceId: current.serviceId }, select: { serviceId: true } } },
      });
      const people = seated.filter((person) => person.services.length > 0);
      const staffId = current.staffId ?? (people.length === 1 ? people[0].id : null);
      if (!staffId || !people.some((person) => person.id === staffId)) {
        throw new ApiError(400, "Elige quién atiende esta cita", "STAFF_REQUIRED");
      }

      const offered = await listOfferedSlots(tx, tenant.id, current.serviceId, input.date, Date.now(), minutes, {
        staffId,
        skipNotice: true,
        skipWindow: true,
        ignoreBookingId: current.id,
        exactDuration: true,
      });
      if (!offered.includes(input.time)) {
        const open = await listOfferedSlots(tx, tenant.id, current.serviceId, input.date, Date.now(), minutes, {
          staffId,
          skipNotice: true,
          skipWindow: true,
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
          tenantId: tenant.id,
          status: { in: ["PENDING", "CONFIRMED"] },
          startsAt: { lt: endsAt },
          endsAt: { gt: startsAt },
          OR: [{ staffId }, { staffId: null }],
        },
        select: { id: true },
      });
      if (overlap) throw new ApiError(409, "A esa hora ya hay alguien en la lista", "SLOT_TAKEN");

      return tx.booking.update({
        where: { id: current.id },
        data: { startsAt, endsAt, staffId },
        include: bookingInclude,
      });
    }),
  );
  return toBookingDto(booking);
}

const bookingInclude = {
  service: { select: { name: true, currency: true, priceCents: true, durationMode: true, durationMinutes: true, durationMinMinutes: true } },
  staff: { select: { name: true } },
} as const;

export async function updateBookingDetails(
  slug: string,
  bookingId: string,
  request: Request,
  input: { customerName: string; customerPhone?: string; notes?: string },
) {
  const tenant = await requireTenantAdmin(slug, request);
  const current = await db(() =>
    prisma.booking.findFirst({
      where: { id: bookingId, tenantId: tenant.id },
      select: { id: true },
    }),
  );
  if (!current) throw new ApiError(404, "No existe esa reserva", "NOT_FOUND");
  const booking = await db(() =>
    prisma.booking.update({
      where: { id: current.id },
      data: {
        customerName: input.customerName,
        customerPhone: input.customerPhone ?? null,
        notes: input.notes ?? null,
      },
      include: bookingInclude,
    }),
  );
  return toBookingDto(booking);
}

export async function updateBookingStatus(
  slug: string,
  bookingId: string,
  request: Request,
  status: "CANCELLED" | "COMPLETED" | "NO_SHOW",
) {
  const tenant = await requireTenantAdmin(slug, request);
  const booking = await db(() =>
    prisma.booking.findFirst({
      where: { id: bookingId, tenantId: tenant.id },
      include: { service: { select: { name: true, currency: true, priceCents: true, durationMode: true, durationMinutes: true, durationMinMinutes: true } }, staff: { select: { name: true } } },
    }),
  );
  if (!booking) throw new ApiError(404, "No existe esa reserva", "NOT_FOUND");
  if (booking.status === "CANCELLED" && status !== "CANCELLED") {
    throw new ApiError(409, "Una reserva cancelada no se puede cambiar", "INVALID_STATUS");
  }
  const updated = await db(() =>
    prisma.booking.update({
      where: { id: booking.id },
      data: { status },
      include: { service: { select: { name: true, currency: true, priceCents: true, durationMode: true, durationMinutes: true, durationMinMinutes: true } }, staff: { select: { name: true } } },
    }),
  );
  return toBookingDto(updated);
}
