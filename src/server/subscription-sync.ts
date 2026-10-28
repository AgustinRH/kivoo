import type Stripe from "stripe";
import type { SubscriptionStatus } from "@prisma/client";
import { planByPrice } from "@/lib/plans";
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
  if (!tenant) {
    if (subscription.status === "canceled" || subscription.status === "incomplete_expired") return;
    throw new ApiError(500, "El negocio de la suscripción todavía no existe", "TENANT_NOT_READY");
  }

  const price = subscription.items.data[0]?.price;
  const plan = planByPrice(price?.unit_amount, price?.currency);
  const status = mapStatus(subscription, plan !== null);
  if (!status) return;

  await db(() =>
    prisma.tenant.update({
      where: { id: tenant.id },
      data: {
        subscriptionStatus: status,
        stripeSubscriptionId: subscription.id,
        ...(stripeCustomerId ? { stripeCustomerId } : {}),
        ...(subscription.trial_end ? { trialEndsAt: new Date(subscription.trial_end * 1000) } : {}),
        ...(plan
          ? {
              planKey: plan.key,
              maxServices: plan.maxServices,
              maxBookingsPerMonth: plan.maxBookingsPerMonth,
            }
          : {}),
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
        console.error("La suscripción activa no coincide con un plan de Kivoo", {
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
