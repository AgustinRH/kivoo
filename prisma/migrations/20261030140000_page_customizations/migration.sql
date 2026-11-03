CREATE TABLE "page_customizations" (
    "id" TEXT NOT NULL,
    "businessName" VARCHAR(80) NOT NULL,
    "contactName" VARCHAR(80) NOT NULL,
    "email" VARCHAR(160) NOT NULL,
    "phone" VARCHAR(30),
    "pageAddress" VARCHAR(160),
    "message" VARCHAR(2000) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "page_customizations_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "page_customizations_createdAt_idx" ON "page_customizations"("createdAt");
