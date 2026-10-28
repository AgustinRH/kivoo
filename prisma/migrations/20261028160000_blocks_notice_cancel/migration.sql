ALTER TABLE "tenants" ADD COLUMN "minNoticeMinutes" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "tenants" ADD COLUMN "bookingWindowDays" INTEGER NOT NULL DEFAULT 90;

CREATE TABLE "time_blocks" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "date" VARCHAR(10) NOT NULL,
    "startTime" VARCHAR(5) NOT NULL,
    "endTime" VARCHAR(5) NOT NULL,
    "note" VARCHAR(160),

    CONSTRAINT "time_blocks_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "time_blocks_tenantId_date_idx" ON "time_blocks"("tenantId", "date");

ALTER TABLE "time_blocks" ADD CONSTRAINT "time_blocks_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "bookings" ADD COLUMN "cancelToken" TEXT;
UPDATE "bookings" SET "cancelToken" = "id" WHERE "cancelToken" IS NULL;
ALTER TABLE "bookings" ALTER COLUMN "cancelToken" SET NOT NULL;
CREATE UNIQUE INDEX "bookings_cancelToken_key" ON "bookings"("cancelToken");
