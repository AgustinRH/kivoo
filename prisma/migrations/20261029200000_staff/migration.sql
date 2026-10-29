ALTER TABLE "bookings" ADD COLUMN "staffId" TEXT;

CREATE TABLE "staff" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "staff_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "staff_services" (
  "staffId" TEXT NOT NULL,
  "serviceId" TEXT NOT NULL,
  CONSTRAINT "staff_services_pkey" PRIMARY KEY ("staffId", "serviceId")
);

CREATE TABLE "staff_hours" (
  "id" TEXT NOT NULL,
  "staffId" TEXT NOT NULL,
  "dayOfWeek" INTEGER NOT NULL,
  "startTime" VARCHAR(5) NOT NULL,
  "endTime" VARCHAR(5) NOT NULL,
  CONSTRAINT "staff_hours_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "staff_absences" (
  "id" TEXT NOT NULL,
  "staffId" TEXT NOT NULL,
  "date" VARCHAR(10) NOT NULL,
  "startTime" VARCHAR(5),
  "endTime" VARCHAR(5),
  "note" VARCHAR(160),
  CONSTRAINT "staff_absences_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "bookings_staffId_idx" ON "bookings"("staffId");
CREATE INDEX "staff_tenantId_isActive_idx" ON "staff"("tenantId", "isActive");
CREATE INDEX "staff_services_serviceId_idx" ON "staff_services"("serviceId");
CREATE INDEX "staff_hours_staffId_dayOfWeek_idx" ON "staff_hours"("staffId", "dayOfWeek");
CREATE INDEX "staff_absences_staffId_date_idx" ON "staff_absences"("staffId", "date");

ALTER TABLE "bookings" ADD CONSTRAINT "bookings_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "staff" ADD CONSTRAINT "staff_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "staff_services" ADD CONSTRAINT "staff_services_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "staff_services" ADD CONSTRAINT "staff_services_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "services"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "staff_hours" ADD CONSTRAINT "staff_hours_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "staff_absences" ADD CONSTRAINT "staff_absences_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;
