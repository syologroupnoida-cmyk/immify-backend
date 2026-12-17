CREATE TYPE "ContactEnquiryStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'RESOLVED');

CREATE TABLE "contact_enquiries" (
  "id" TEXT NOT NULL,
  "fullName" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "mobileNumber" TEXT NOT NULL,
  "weddingCity" TEXT NOT NULL,
  "weddingDate" DATE NOT NULL,
  "servicesRequired" TEXT NOT NULL,
  "message" TEXT,
  "status" "ContactEnquiryStatus" NOT NULL DEFAULT 'OPEN',
  "adminNote" TEXT,
  "handledByAdminId" TEXT,
  "resolvedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "contact_enquiries_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "contact_enquiries_status_createdAt_idx"
  ON "contact_enquiries"("status", "createdAt");
CREATE INDEX "contact_enquiries_email_createdAt_idx"
  ON "contact_enquiries"("email", "createdAt");
CREATE INDEX "contact_enquiries_mobileNumber_createdAt_idx"
  ON "contact_enquiries"("mobileNumber", "createdAt");
