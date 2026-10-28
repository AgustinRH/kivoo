import { handleStripeWebhook } from "@/server/stripe-webhook";

export async function POST(request: Request) {
  return handleStripeWebhook(request);
}
