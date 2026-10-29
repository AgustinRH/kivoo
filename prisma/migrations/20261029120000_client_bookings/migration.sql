ALTER TABLE "bookings" ADD COLUMN "clientId" TEXT;

CREATE INDEX "bookings_clientId_idx" ON "bookings"("clientId");

ALTER TABLE "bookings" ADD CONSTRAINT "bookings_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
