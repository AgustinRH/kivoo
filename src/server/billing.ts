import type Stripe from "stripe";
import { appUrl } from "@/lib/app-url";
import { PLANS, planByKey, type Plan, type PlanKey } from "@/lib/plans";
import { TRIAL_DAYS } from "@/lib/subscription";
import { ApiError } from "@/server/http";
import { getStripe } from "@/server/stripe";

type CheckoutTenant = {
  id: string;
  slug: string;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  trialEndsAt: Date | null;
};

type PriceCatalog = { entries: Record<PlanKey, { productId: string; priceId: string }> };

let catalogCache: PriceCatalog | null = null;

function productOf(price: Stripe.Price): string {
  return typeof price.product === "string" ? price.product : price.product.id;
}

async function planProduct(plan: Plan): Promise<string> {
  const stripe = getStripe();
  const listed = await stripe.products.list({ active: true, limit: 100 });
  const found = listed.data.find((item) => item.metadata?.kivoo_plan === plan.key);
  if (found) return found.id;
  const created = await stripe.products.create({
    name: `Kivoo ${plan.name}`,
    metadata: { kivoo_plan: plan.key },
  });
  return created.id;
}

async function priceOnProduct(plan: Plan, productId: string): Promise<string> {
  const stripe = getStripe();
  const lookup = `kivoo_${plan.key}_monthly`;
  const existing = await stripe.prices.list({ lookup_keys: [lookup], active: true, limit: 1 });
  const found = existing.data[0];
  if (found && found.unit_amount === plan.priceCents && found.currency === "eur" && productOf(found) === productId) {
    return found.id;
  }
  const price = await stripe.prices.create({
    product: productId,
    currency: "eur",
    unit_amount: plan.priceCents,
    recurring: { interval: "month" },
    lookup_key: lookup,
    transfer_lookup_key: true,
    nickname: `Kivoo ${plan.name}`,
  });
  if (found && found.id !== price.id) {
    await stripe.prices.update(found.id, { active: false });
  }
  return price.id;
}

export async function priceCatalog(): Promise<PriceCatalog> {
  if (catalogCache) return catalogCache;
  const stripe = getStripe();
  const entries = {} as PriceCatalog["entries"];
  for (const plan of PLANS) {
    if (plan.key === "pro" && process.env.STRIPE_PRO_PRICE_ID?.trim()) {
      const price = await stripe.prices.retrieve(process.env.STRIPE_PRO_PRICE_ID.trim());
      entries.pro = { productId: productOf(price), priceId: price.id };
      continue;
    }
    const productId = await planProduct(plan);
    entries[plan.key] = { productId, priceId: await priceOnProduct(plan, productId) };
  }
  const pro = entries.pro;
  const extras = await stripe.prices.list({ product: pro.productId, active: true, limit: 100 });
  for (const extra of extras.data) {
    if (extra.id !== pro.priceId && extra.recurring?.interval === "month") {
      await stripe.prices.update(extra.id, { active: false });
    }
  }
  catalogCache = { entries };
  return catalogCache;
}

export function grantsFreeTrial(tenant: CheckoutTenant): boolean {
  return !tenant.trialEndsAt && !tenant.stripeSubscriptionId;
}

export async function prepareStripePlans(): Promise<void> {
  portalConfiguration = null;
  catalogCache = null;
  await priceCatalog();
  await ensurePortalConfiguration();
}

export async function createPlanCheckout(tenant: CheckoutTenant, email: string, planKey: string): Promise<string> {
  const plan = planByKey(planKey) ?? planByKey("pro");
  if (!plan) throw new ApiError(400, "Elige un plan", "PLAN");
  const stripe = getStripe();
  const catalog = await priceCatalog();
  const price = catalog.entries[plan.key].priceId;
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

let portalConfiguration: string | null = null;

function portalFeatures(catalog: PriceCatalog): Stripe.BillingPortal.ConfigurationCreateParams.Features {
  return {
    invoice_history: { enabled: true },
    payment_method_update: { enabled: true },
    subscription_cancel: {
      enabled: true,
      mode: "at_period_end",
      proration_behavior: "none",
    },
    subscription_update: {
      enabled: true,
      default_allowed_updates: ["price"],
      proration_behavior: "create_prorations",
      products: PLANS.map((plan) => ({
        product: catalog.entries[plan.key].productId,
        prices: [catalog.entries[plan.key].priceId],
      })),
    },
  };
}

async function ensurePortalConfiguration(): Promise<string> {
  if (portalConfiguration) return portalConfiguration;
  const stripe = getStripe();
  const origin = appUrl().origin;
  const catalog = await priceCatalog();
  const features = portalFeatures(catalog);
  const listed = await stripe.billingPortal.configurations.list({ active: true, limit: 100 });
  const found = listed.data.find((item) => item.metadata?.kivoo === "portal");
  if (found) {
    await stripe.billingPortal.configurations.update(found.id, { features });
    portalConfiguration = found.id;
    return found.id;
  }
  const created = await stripe.billingPortal.configurations.create({
    name: "Kivoo",
    metadata: { kivoo: "portal" },
    business_profile: {
      headline: "Gestiona tu suscripción de Kivoo",
      privacy_policy_url: `${origin}/privacidad`,
      terms_of_service_url: `${origin}/condiciones`,
    },
    features,
  });
  portalConfiguration = created.id;
  return created.id;
}

export async function createBillingPortal(
  tenant: { slug: string; stripeCustomerId: string | null },
  returnTo: string | null,
): Promise<string> {
  if (!tenant.stripeCustomerId) {
    throw new ApiError(409, "Este negocio no tiene una suscripción en Stripe", "NO_STRIPE_CUSTOMER");
  }
  const dashboard = `/dashboard/${tenant.slug}/settings`;
  const admin = `/super-admin/${tenant.slug}`;
  const path = returnTo === admin || returnTo === dashboard ? returnTo : dashboard;
  try {
    const stripe = getStripe();
    const configuration = await ensurePortalConfiguration();
    const session = await stripe.billingPortal.sessions.create({
      customer: tenant.stripeCustomerId,
      configuration,
      return_url: `${appUrl().origin}${path}`,
    });
    return session.url;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    console.error(error);
    throw new ApiError(502, "No se pudo abrir el portal de Stripe", "STRIPE_PORTAL");
  }
}
