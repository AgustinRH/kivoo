-- AlterTable
ALTER TABLE "bookings" ADD COLUMN "stripeCheckoutSessionId" TEXT;

-- CreateTable
CREATE TABLE "availability" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "startTime" VARCHAR(5) NOT NULL,
    "endTime" VARCHAR(5) NOT NULL,

    CONSTRAINT "availability_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "bookings_stripeCheckoutSessionId_key" ON "bookings"("stripeCheckoutSessionId");

-- CreateIndex
CREATE INDEX "availability_tenantId_idx" ON "availability"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "availability_tenantId_dayOfWeek_key" ON "availability"("tenantId", "dayOfWeek");

-- AddForeignKey
ALTER TABLE "availability" ADD CONSTRAINT "availability_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
