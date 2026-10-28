import { Prisma } from "@prisma/client";
import { ApiError } from "@/server/http";
import { toBookingDto, toBookingReceipt } from "@/server/mappers";
import { db, prisma } from "@/server/prisma";
import { getStripe } from "@/server/stripe";
import { assertSubscriptionActive, monthStart, requireTenant, requireTenantAdmin } from "@/server/tenants";
import { getAvailableSlots } from "@/lib/availability";
import { madridDate, madridTime } from "@/lib/time";
import { parseCustomFields, type CreateBookingInput } from "@/lib/validators";

export async function listBookings(slug: string, request: Request) {
  const tenant = await requireTenantAdmin(slug, request);
  const url = new URL(request.url);
  const status = url.searchParams.get("status");
  const date = url.searchParams.get("date");
  const allowed = ["PENDING", "CONFIRMED", "CANCELLED", "COMPLETED", "NO_SHOW"];
  const bookings = await db(() =>
    prisma.booking.findMany({
      where: {
        tenantId: tenant.id,
        ...(status && allowed.includes(status) ? { status: status as "PENDING" } : {}),
        ...(date && /^\d{4}-\d{2}-\d{2}$/.test(date)
          ? {
              startsAt: {
                gte: new Date(`${date}T00:00:00.000Z`),
                lt: new Date(Date.parse(`${date}T00:00:00.000Z`) + 48 * 60 * 60 * 1000),
              },
            }
          : {}),
      },
      include: { service: { select: { name: true, currency: true } } },
      orderBy: { startsAt: "desc" },
    }),
  );
  const filtered = date
    ? bookings.filter((booking) => madridDate(booking.startsAt) === date)
    : bookings;
  return filtered.map(toBookingDto);
}

export async function getBookingReceipt(slug: string, bookingId: string) {
  const tenant = await requireTenant(slug);
  const booking = await db(() =>
    prisma.booking.findFirst({
      where: { id: bookingId, tenantId: tenant.id },
      include: { service: { select: { name: true, currency: true } } },
    }),
  );
  if (!booking) throw new ApiError(404, "No existe esa reserva", "NOT_FOUND");
  return toBookingReceipt(booking);
}

export async function createBooking(slug: string, input: CreateBookingInput) {
  const tenant = await requireTenant(slug);
  assertSubscriptionActive(tenant);
  const customFields = parseCustomFields(tenant.niche, input.customFields);
  const startsAt = new Date(input.startsAt);
  if (startsAt.getTime() < Date.now() - 60_000) {
    throw new ApiError(400, "La reserva tiene que ser en el futuro", "INVALID_DATE");
  }
  const openSlots = await getAvailableSlots(tenant.id, input.serviceId, madridDate(startsAt));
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

      const endsAt = new Date(startsAt.getTime() + service.durationMinutes * 60_000);
      const overlap = await tx.booking.findFirst({
        where: {
          serviceId: service.id,
          status: { in: ["PENDING", "CONFIRMED"] },
          startsAt: { lt: endsAt },
          endsAt: { gt: startsAt },
        },
        select: { id: true },
      });
      if (overlap) throw new ApiError(409, "Ese horario ya está ocupado", "SLOT_TAKEN");

      const chargeDeposit = tenant.depositsEnabled && service.depositCents > 0;
      return tx.booking.create({
        data: {
          tenantId: tenant.id,
          serviceId: service.id,
          customerName: input.customerName,
          customerEmail: input.customerEmail,
          customerPhone: input.customerPhone,
          startsAt,
          endsAt,
          status: chargeDeposit ? "PENDING" : "CONFIRMED",
          customFields: customFields as Prisma.InputJsonValue,
          depositCents: chargeDeposit ? service.depositCents : 0,
          depositStatus: chargeDeposit ? "PENDING" : "NOT_REQUIRED",
          notes: input.notes,
        },
        include: { service: { select: { name: true, currency: true } } },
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

export async function updateBookingStatus(
  slug: string,
  bookingId: string,
  request: Request,
  status: "CANCELLED" | "COMPLETED",
) {
  const tenant = await requireTenantAdmin(slug, request);
  const booking = await db(() =>
    prisma.booking.findFirst({
      where: { id: bookingId, tenantId: tenant.id },
      include: { service: { select: { name: true, currency: true } } },
    }),
  );
  if (!booking) throw new ApiError(404, "No existe esa reserva", "NOT_FOUND");
  if (booking.status === "CANCELLED" && status === "COMPLETED") {
    throw new ApiError(409, "Una reserva cancelada no se puede completar", "INVALID_STATUS");
  }
  const updated = await db(() =>
    prisma.booking.update({
      where: { id: booking.id },
      data: { status },
      include: { service: { select: { name: true, currency: true } } },
    }),
  );
  return toBookingDto(updated);
}
