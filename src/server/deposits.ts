import type Stripe from "stripe";
import { ApiError } from "@/server/http";
import { db, prisma } from "@/server/prisma";

async function findBooking(intent: Stripe.PaymentIntent) {
  const byIntent = await db(() =>
    prisma.booking.findUnique({
      where: { stripePaymentIntentId: intent.id },
      include: { service: { select: { currency: true } } },
    }),
  );
  if (byIntent) return byIntent;

  const bookingId = intent.metadata.bookingId;
  if (!bookingId) return null;
  return db(() =>
    prisma.booking.findUnique({
      where: { id: bookingId },
      include: { service: { select: { currency: true } } },
    }),
  );
}

function paymentMatches(intent: Stripe.PaymentIntent, depositCents: number, currency: string): boolean {
  return intent.amount_received === depositCents && intent.currency.toLowerCase() === currency.toLowerCase();
}

export async function markDepositPaid(intent: Stripe.PaymentIntent): Promise<void> {
  const booking = await findBooking(intent);
  if (!booking) {
    if (intent.metadata.bookingId) {
      throw new ApiError(500, "La reserva todavía no está disponible", "BOOKING_NOT_READY");
    }
    return;
  }
  if (booking.depositCents === 0 || booking.depositStatus === "PAID" || booking.depositStatus === "REFUNDED") {
    return;
  }
  if (intent.metadata.tenantId && intent.metadata.tenantId !== booking.tenantId) {
    console.error("El tenant del pago no coincide con la reserva", booking.id);
    return;
  }
  if (!paymentMatches(intent, booking.depositCents, booking.service.currency)) {
    console.error("El importe de Stripe no coincide con el anticipo", {
      bookingId: booking.id,
      amount: intent.amount_received,
      currency: intent.currency,
    });
    return;
  }

  await db(() =>
    prisma.booking.update({
      where: { id: booking.id },
      data: {
        depositStatus: "PAID",
        status: booking.status === "PENDING" ? "CONFIRMED" : booking.status,
        stripePaymentIntentId: intent.id,
      },
    }),
  );
}

export async function markDepositFailed(intent: Stripe.PaymentIntent): Promise<void> {
  const booking = await findBooking(intent);
  if (!booking) {
    if (intent.metadata.bookingId) {
      throw new ApiError(500, "La reserva todavía no está disponible", "BOOKING_NOT_READY");
    }
    return;
  }
  if (booking.depositStatus === "PAID" || booking.depositStatus === "REFUNDED" || booking.depositStatus === "NOT_REQUIRED") {
    return;
  }
  await db(() =>
    prisma.booking.update({
      where: { id: booking.id },
      data: { depositStatus: "FAILED", stripePaymentIntentId: intent.id },
    }),
  );
}

export async function markCheckoutPaid(session: Stripe.Checkout.Session): Promise<void> {
  if (session.payment_status !== "paid") return;
  const bookingId = session.metadata?.bookingId;
  const paymentIntentId =
    typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id;
  if (!bookingId || !paymentIntentId) return;

  const { stripeForWebhook } = await import("@/server/stripe");
  const intent = await stripeForWebhook().paymentIntents.retrieve(paymentIntentId);
  if (!intent.metadata.bookingId) {
    intent.metadata = {
      ...intent.metadata,
      bookingId,
      tenantId: session.metadata?.tenantId ?? intent.metadata.tenantId ?? "",
    };
  }
  await markDepositPaid(intent);
}

export async function markDepositRefunded(charge: Stripe.Charge): Promise<void> {
  const paymentIntentId =
    typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent?.id;
  if (!paymentIntentId) return;

  const booking = await db(() =>
    prisma.booking.findUnique({ where: { stripePaymentIntentId: paymentIntentId } }),
  );
  if (!booking || booking.depositStatus === "REFUNDED") return;
  if (charge.amount_refunded < booking.depositCents) {
    console.error("Reembolso parcial, el anticipo sigue cobrado", booking.id);
    return;
  }

  await db(() =>
    prisma.booking.update({
      where: { id: booking.id },
      data: { depositStatus: "REFUNDED" },
    }),
  );
}
