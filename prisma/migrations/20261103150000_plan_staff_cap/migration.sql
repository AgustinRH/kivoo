ALTER TABLE "tenants" DROP CONSTRAINT "tenants_teamSize_check";
ALTER TABLE "tenants" ADD CONSTRAINT "tenants_teamSize_check" CHECK ("teamSize" BETWEEN 1 AND 10);
