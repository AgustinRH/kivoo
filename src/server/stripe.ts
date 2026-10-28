import Stripe from "stripe";
import { ApiError } from "@/server/http";

export function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    throw new ApiError(500, "Stripe no está configurado", "STRIPE_NOT_CONFIGURED");
  }
  return new Stripe(key);
}

export function stripeForWebhook(): Stripe {
  return new Stripe(process.env.STRIPE_SECRET_KEY || "sk_test_webhook_only");
}
