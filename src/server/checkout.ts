import { Prisma } from "@prisma/client";
import { getAvailableSlots, slotOnDate } from "@/lib/availability";
import { appUrl } from "@/lib/app-url";
import { parseCustomFields, type CheckoutInput } from "@/lib/validators";
import { toBookingReceipt } from "@/server/mappers";
import { ApiError } from "@/server/http";
import { db, prisma } from "@/server/prisma";
import { getStripe } from "@/server/stripe";
import { assertSubscriptionActive, monthStart } from "@/server/tenants";

export async function startCheckout(input: CheckoutInput) {
  const tenant = await db(() => prisma.tenant.findUnique({ where: { id: input.tenantId } }));
  if (!tenant) throw new ApiError(404, "No existe ese espacio", "NOT_FOUND");
  assertSubscriptionActive(tenant);

  const slots = await getAvailableSlots(tenant.id, input.serviceId, input.date);
  if (!slots.includes(input.timeSlot)) {
    throw new ApiError(409, "Ese horario ya no está libre", "SLOT_TAKEN");
  }

  const customFields = parseCustomFields(tenant.niche, input.customFields);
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

      const { startsAt, endsAt } = slotOnDate(input.date, input.timeSlot, service.durationMinutes);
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
          customerName: input.clientName,
          customerEmail: input.clientEmail,
          customerPhone: input.clientPhone,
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

  if (booking.depositCents === 0) {
    return { booking: toBookingReceipt(booking), url: null, paymentError: null };
  }
  if (!process.env.STRIPE_SECRET_KEY) {
    return {
      booking: toBookingReceipt(booking),
      url: null,
      paymentError: "Stripe no está configurado. La reserva queda pendiente hasta que el webhook confirme el anticipo.",
    };
  }

  try {
    const origin = appUrl().origin;
    const session = await getStripe().checkout.sessions.create(
      {
        mode: "payment",
        customer_email: booking.customerEmail,
        client_reference_id: booking.id,
        metadata: { bookingId: booking.id, tenantId: booking.tenantId },
        payment_intent_data: {
          metadata: { bookingId: booking.id, tenantId: booking.tenantId },
          description: `Anticipo de ${booking.service.name}`,
        },
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: booking.service.currency.toLowerCase(),
              unit_amount: booking.depositCents,
              product_data: { name: `Anticipo · ${booking.service.name}` },
            },
          },
        ],
        success_url: `${origin}/success?slug=${tenant.slug}&booking=${booking.id}&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/${tenant.slug}/book/${booking.serviceId}?cancelled=1`,
      },
      { idempotencyKey: `checkout_${booking.id}` },
    );
    await db(() =>
      prisma.booking.update({
        where: { id: booking.id },
        data: { stripeCheckoutSessionId: session.id },
      }),
    );
    if (!session.url) {
      throw new ApiError(502, "Stripe no devolvió la dirección de pago", "STRIPE_ERROR");
    }
    return { booking: toBookingReceipt(booking), url: session.url, paymentError: null };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    console.error(error);
    return {
      booking: toBookingReceipt(booking),
      url: null,
      paymentError: "No se pudo iniciar el cobro. La reserva sigue pendiente y solo se confirmará por el webhook de Stripe.",
    };
  }
}
