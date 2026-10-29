ALTER TABLE "tenants" ADD COLUMN "address" VARCHAR(160);

CREATE TABLE "reviews" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "stars" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reviews_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "reviews_tenantId_userId_key" ON "reviews"("tenantId", "userId");
CREATE INDEX "reviews_tenantId_idx" ON "reviews"("tenantId");

ALTER TABLE "reviews" ADD CONSTRAINT "reviews_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_stars_check" CHECK ("stars" >= 1 AND "stars" <= 5);

UPDATE "tenants" SET "address" = 'Calle del Rosal 12, Madrid' WHERE "slug" = 'bruma' AND "address" IS NULL;
UPDATE "tenants" SET "address" = 'Calle de la Universidad 4, Madrid' WHERE "slug" = 'aula' AND "address" IS NULL;
UPDATE "tenants" SET "address" = 'Calle de la Luz 8, Madrid' WHERE "slug" = 'fotografo' AND "address" IS NULL;
UPDATE "tenants" SET "address" = 'Avenida de los Pinos 3, Madrid' WHERE "slug" = 'peludos' AND "address" IS NULL;
UPDATE "tenants" SET "address" = 'Calle del Tintero 15, Madrid' WHERE "slug" = 'tinta' AND "address" IS NULL;
