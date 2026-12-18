UPDATE "contact_enquiries"
SET "message" = '[No message provided]'
WHERE "message" IS NULL;

ALTER TABLE "contact_enquiries"
  DROP COLUMN "weddingCity",
  DROP COLUMN "weddingDate",
  DROP COLUMN "servicesRequired",
  ALTER COLUMN "message" SET NOT NULL;
