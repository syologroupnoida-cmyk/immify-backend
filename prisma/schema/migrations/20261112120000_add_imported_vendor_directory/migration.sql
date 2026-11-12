CREATE TABLE "imported_vendors" (
    "id" TEXT NOT NULL,
    "companyName" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "websiteUrl" TEXT,
    "normalizedWebsite" TEXT,
    "phone" TEXT,
    "normalizedPhone" TEXT,
    "emails" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "address" TEXT,
    "city" TEXT,
    "state" TEXT,
    "pincode" TEXT,
    "rating" DOUBLE PRECISION,
    "reviewCount" INTEGER,
    "googleMapsUrl" TEXT,
    "googleCid" TEXT,
    "sourceKeyword" TEXT,
    "sourceLocation" TEXT,
    "sourceFingerprint" TEXT NOT NULL,
    "sourceRow" INTEGER,
    "validationIssues" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "importedByAdminId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "imported_vendors_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "imported_vendors_sourceFingerprint_key" ON "imported_vendors"("sourceFingerprint");
CREATE INDEX "imported_vendors_isPublished_createdAt_idx" ON "imported_vendors"("isPublished", "createdAt");
CREATE INDEX "imported_vendors_companyName_idx" ON "imported_vendors"("companyName");
CREATE INDEX "imported_vendors_category_idx" ON "imported_vendors"("category");
CREATE INDEX "imported_vendors_city_idx" ON "imported_vendors"("city");
CREATE INDEX "imported_vendors_state_idx" ON "imported_vendors"("state");
CREATE INDEX "imported_vendors_googleCid_idx" ON "imported_vendors"("googleCid");
CREATE INDEX "imported_vendors_normalizedPhone_idx" ON "imported_vendors"("normalizedPhone");
CREATE INDEX "imported_vendors_normalizedWebsite_idx" ON "imported_vendors"("normalizedWebsite");
