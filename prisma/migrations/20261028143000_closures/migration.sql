CREATE TYPE "ClosureKind" AS ENUM ('closed', 'vacation');

CREATE TABLE "closures" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "date" VARCHAR(10) NOT NULL,
    "kind" "ClosureKind" NOT NULL,
    "note" VARCHAR(160),

    CONSTRAINT "closures_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "closures_tenantId_date_key" ON "closures"("tenantId", "date");
CREATE INDEX "closures_tenantId_date_idx" ON "closures"("tenantId", "date");

ALTER TABLE "closures" ADD CONSTRAINT "closures_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
