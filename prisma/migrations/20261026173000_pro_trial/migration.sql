-- AlterTable
ALTER TABLE "tenants" ADD COLUMN "trialEndsAt" TIMESTAMP(3);

-- A single Pro plan. Spaces created before billing stay usable.
ALTER TABLE "tenants" ALTER COLUMN "planKey" SET DEFAULT 'pro';
ALTER TABLE "tenants" ALTER COLUMN "subscriptionStatus" SET DEFAULT 'incomplete';
ALTER TABLE "tenants" ALTER COLUMN "maxServices" SET DEFAULT 50;
ALTER TABLE "tenants" ALTER COLUMN "maxBookingsPerMonth" SET DEFAULT 1000;

UPDATE "tenants"
SET
  "planKey" = 'pro',
  "maxServices" = GREATEST("maxServices", 50),
  "maxBookingsPerMonth" = GREATEST("maxBookingsPerMonth", 1000),
  "subscriptionStatus" = 'active'
WHERE "stripeSubscriptionId" IS NULL;
