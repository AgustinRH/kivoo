ALTER TABLE "tenants" ADD COLUMN "teamSize" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "tenants" ADD CONSTRAINT "tenants_teamSize_check" CHECK ("teamSize" IN (1, 2, 3));
ALTER TABLE "staff" ADD COLUMN "photoUrl" VARCHAR(500);
