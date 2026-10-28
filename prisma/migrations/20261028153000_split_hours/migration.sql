DROP INDEX "availability_tenantId_dayOfWeek_key";

CREATE UNIQUE INDEX "availability_tenantId_dayOfWeek_startTime_key" ON "availability"("tenantId", "dayOfWeek", "startTime");
