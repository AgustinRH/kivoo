CREATE TYPE "DurationMode" AS ENUM ('fixed', 'range');

ALTER TABLE "services"
  ADD COLUMN "durationMode" "DurationMode" NOT NULL DEFAULT 'fixed',
  ADD COLUMN "durationMinMinutes" INTEGER,
  ADD COLUMN "durationMaxMinutes" INTEGER,
  ADD COLUMN "durationStepMinutes" INTEGER;
