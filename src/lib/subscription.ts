export const PRO_PRICE_CENTS = 1900;
export const PRO_CURRENCY = "eur";
export const TRIAL_DAYS = 7;

type SubscriptionSnapshot = {
  subscriptionStatus: string;
  trialEndsAt: Date | null;
};

export function subscriptionAcceptsBookings(tenant: SubscriptionSnapshot, now = Date.now()): boolean {
  if (tenant.subscriptionStatus === "ACTIVE") return true;
  return (
    tenant.subscriptionStatus === "TRIALING" &&
    tenant.trialEndsAt !== null &&
    tenant.trialEndsAt.getTime() > now
  );
}

export function trialHasEnded(tenant: SubscriptionSnapshot, now = Date.now()): boolean {
  return tenant.trialEndsAt !== null && tenant.trialEndsAt.getTime() <= now;
}
