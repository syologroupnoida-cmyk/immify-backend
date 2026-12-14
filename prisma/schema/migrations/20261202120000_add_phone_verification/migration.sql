ALTER TYPE "EmailOtpPurpose" ADD VALUE IF NOT EXISTS 'PHONE_VERIFICATION';

ALTER TABLE "users" ADD COLUMN "phoneVerifiedAt" TIMESTAMP(3);

-- Existing accounts predate mobile verification. Treat their current phone
-- numbers as verified so this release does not unexpectedly lock them out.
UPDATE "users"
SET "phoneVerifiedAt" = CURRENT_TIMESTAMP
WHERE "phone" IS NOT NULL;

CREATE TYPE "RegistrationVerificationChannel" AS ENUM ('EMAIL', 'PHONE');

CREATE TABLE "registration_verifications" (
  "id" TEXT NOT NULL,
  "channel" "RegistrationVerificationChannel" NOT NULL,
  "identifier" TEXT NOT NULL,
  "codeHash" TEXT NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "verifiedAt" TIMESTAMP(3),
  "tokenHash" TEXT,
  "tokenExpiresAt" TIMESTAMP(3),
  "consumedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "registration_verifications_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "registration_verifications_tokenHash_key"
  ON "registration_verifications"("tokenHash");
CREATE INDEX "registration_verifications_channel_identifier_createdAt_idx"
  ON "registration_verifications"("channel", "identifier", "createdAt");
CREATE INDEX "registration_verifications_expiresAt_idx"
  ON "registration_verifications"("expiresAt");
