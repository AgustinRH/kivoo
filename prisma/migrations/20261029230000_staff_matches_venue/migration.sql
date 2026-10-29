ALTER TABLE "staff" ADD COLUMN "matchesVenue" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "staff_absences" ADD COLUMN "venueBlockId" TEXT;
CREATE INDEX "staff_absences_venueBlockId_idx" ON "staff_absences"("venueBlockId");
