CREATE TABLE "weekly_pauses" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "startTime" VARCHAR(5) NOT NULL,
    "endTime" VARCHAR(5) NOT NULL,
    "note" VARCHAR(160),

    CONSTRAINT "weekly_pauses_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "weekly_pauses_tenantId_dayOfWeek_idx" ON "weekly_pauses"("tenantId", "dayOfWeek");

ALTER TABLE "weekly_pauses" ADD CONSTRAINT "weekly_pauses_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
