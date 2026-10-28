import { appUrl } from "@/lib/app-url";
import { PRO_CURRENCY, PRO_PRICE_CENTS, TRIAL_DAYS } from "@/lib/subscription";
import { ApiError } from "@/server/http";
import { getStripe } from "@/server/stripe";

const PRICE_LOOKUP = "kivoo_pro_monthly";

type CheckoutTenant = {
  id: string;
  slug: string;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  trialEndsAt: Date | null;
};

export async function proPriceId(): Promise<string> {
  const configured = process.env.STRIPE_PRO_PRICE_ID?.trim();
  if (configured) return configured;
  const stripe = getStripe();
  const existing = await stripe.prices.list({ lookup_keys: [PRICE_LOOKUP], active: true, limit: 1 });
  const found = existing.data[0];
  if (found?.unit_amount === PRO_PRICE_CENTS && found.currency === PRO_CURRENCY) return found.id;
  const price = await stripe.prices.create({
    currency: PRO_CURRENCY,
    unit_amount: PRO_PRICE_CENTS,
    recurring: { interval: "month" },
    lookup_key: PRICE_LOOKUP,
    transfer_lookup_key: true,
    product_data: { name: "Kivoo Pro" },
  });
  return price.id;
}

export function grantsFreeTrial(tenant: CheckoutTenant): boolean {
  return !tenant.trialEndsAt && !tenant.stripeSubscriptionId;
}

export async function createProCheckout(tenant: CheckoutTenant, email: string): Promise<string> {
  const stripe = getStripe();
  const price = await proPriceId();
  const origin = appUrl().origin;
  const trial = grantsFreeTrial(tenant);
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    client_reference_id: tenant.id,
    metadata: { tenantId: tenant.id },
    success_url: `${origin}/dashboard/${tenant.slug}?suscripcion=ok`,
    cancel_url: `${origin}/dashboard/${tenant.slug}?suscripcion=pendiente`,
    line_items: [{ price, quantity: 1 }],
    subscription_data: {
      ...(trial ? { trial_period_days: TRIAL_DAYS } : {}),
      metadata: { tenantId: tenant.id },
    },
    ...(tenant.stripeCustomerId ? { customer: tenant.stripeCustomerId } : { customer_email: email }),
  });
  if (!session.url) throw new ApiError(502, "Stripe no devolvió la página de pago", "STRIPE_CHECKOUT");
  return session.url;
}
