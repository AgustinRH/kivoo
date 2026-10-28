import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { markCheckoutPaid, markDepositFailed, markDepositPaid, markDepositRefunded } from "@/server/deposits";
import { toErrorResponse } from "@/server/http";
import { stripeForWebhook } from "@/server/stripe";
import { rememberSubscriptionCheckout, syncSubscription } from "@/server/subscription-sync";

export async function handleStripeWebhook(request: Request): Promise<NextResponse> {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "Stripe no está configurado", code: "STRIPE_NOT_CONFIGURED" },
      { status: 500 },
    );
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json(
      { error: "Falta la firma de Stripe", code: "MISSING_SIGNATURE" },
      { status: 400 },
    );
  }

  const payload = await request.text();
  let event: Stripe.Event;
  try {
    event = stripeForWebhook().webhooks.constructEvent(payload, signature, secret);
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Firma de Stripe no válida", code: "INVALID_SIGNATURE" },
      { status: 400 },
    );
  }

  try {
    switch (event.type) {
      case "checkout.session.completed":
        if (event.data.object.mode === "subscription") {
          await rememberSubscriptionCheckout(event.data.object);
          break;
        }
        await markCheckoutPaid(event.data.object);
        break;
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
        await syncSubscription(event.data.object);
        break;
      case "payment_intent.succeeded":
        await markDepositPaid(event.data.object);
        break;
      case "payment_intent.payment_failed":
        await markDepositFailed(event.data.object);
        break;
      case "charge.refunded":
        await markDepositRefunded(event.data.object);
        break;
      default:
        break;
    }
    return NextResponse.json({ received: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
