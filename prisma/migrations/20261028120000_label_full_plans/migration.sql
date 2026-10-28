UPDATE "tenants"
SET "planKey" = 'estudio'
WHERE "stripeSubscriptionId" IS NULL
  AND "maxServices" >= 50;
