import type Stripe from "stripe";
import type { SubscriptionStatus } from "@prisma/client";
import { PRO_CURRENCY, PRO_PRICE_CENTS } from "@/lib/subscription";
import { ApiError } from "@/server/http";
import { db, prisma } from "@/server/prisma";

function customerId(customer: Stripe.Subscription["customer"] | Stripe.Checkout.Session["customer"]): string | null {
  if (!customer) return null;
  return typeof customer === "string" ? customer : customer.id;
}

export async function rememberSubscriptionCheckout(session: Stripe.Checkout.Session): Promise<void> {
  if (session.mode !== "subscription") return;
  const tenantId = session.metadata?.tenantId || session.client_reference_id;
  if (!tenantId) return;
  const subscriptionId = typeof session.subscription === "string" ? session.subscription : session.subscription?.id;
  const stripeCustomerId = customerId(session.customer);
  const tenant = await db(() => prisma.tenant.findUnique({ where: { id: tenantId } }));
  if (!tenant) throw new ApiError(500, "El negocio de la suscripción todavía no existe", "TENANT_NOT_READY");
  await db(() =>
    prisma.tenant.update({
      where: { id: tenant.id },
      data: {
        ...(stripeCustomerId ? { stripeCustomerId } : {}),
        ...(subscriptionId ? { stripeSubscriptionId: subscriptionId } : {}),
        planKey: "pro",
      },
    }),
  );
}

export async function syncSubscription(subscription: Stripe.Subscription): Promise<void> {
  const stripeCustomerId = customerId(subscription.customer);
  const tenantId = subscription.metadata?.tenantId;
  const tenant = await db(() =>
    tenantId
      ? prisma.tenant.findUnique({ where: { id: tenantId } })
      : prisma.tenant.findFirst({
          where: {
            OR: [
              { stripeSubscriptionId: subscription.id },
              ...(stripeCustomerId ? [{ stripeCustomerId }] : []),
            ],
          },
        }),
  );
  if (!tenant) throw new ApiError(500, "El negocio de la suscripción todavía no existe", "TENANT_NOT_READY");

  const price = subscription.items.data[0]?.price;
  const priceMatches = price?.unit_amount === PRO_PRICE_CENTS && price.currency.toLowerCase() === PRO_CURRENCY;
  const status = mapStatus(subscription, priceMatches);
  if (!status) return;

  await db(() =>
    prisma.tenant.update({
      where: { id: tenant.id },
      data: {
        subscriptionStatus: status,
        stripeSubscriptionId: subscription.id,
        ...(stripeCustomerId ? { stripeCustomerId } : {}),
        ...(subscription.trial_end ? { trialEndsAt: new Date(subscription.trial_end * 1000) } : {}),
        planKey: "pro",
      },
    }),
  );
}

function mapStatus(subscription: Stripe.Subscription, priceMatches: boolean): SubscriptionStatus | null {
  switch (subscription.status) {
    case "trialing":
      if (!subscription.trial_end) {
        console.error("Suscripción en prueba sin fecha de fin", subscription.id);
        return null;
      }
      return "TRIALING";
    case "active":
      if (!priceMatches) {
        console.error("La suscripción activa no es el plan Pro de 19 €", {
          id: subscription.id,
          amount: subscription.items.data[0]?.price.unit_amount,
          currency: subscription.items.data[0]?.price.currency,
        });
        return null;
      }
      return "ACTIVE";
    case "past_due":
    case "unpaid":
    case "paused":
      return "PAST_DUE";
    case "canceled":
    case "incomplete_expired":
      return "CANCELED";
    case "incomplete":
      return "INCOMPLETE";
    default:
      console.error("Estado de suscripción no reconocido", subscription.status);
      return null;
  }
}
