CREATE TYPE "PaymentProvider" AS ENUM ('STUB', 'RAZORPAY', 'MANUAL');
CREATE TYPE "PaymentPurpose" AS ENUM ('VENDOR_SUBSCRIPTION', 'CREDIT_TOPUP');
CREATE TYPE "CommerceOrderStatus" AS ENUM ('CREATED', 'PAYMENT_PENDING', 'PAID', 'FULFILLED', 'PAYMENT_FAILED', 'CANCELLED', 'REFUNDED', 'PARTIALLY_REFUNDED');
CREATE TYPE "PaymentAttemptStatus" AS ENUM ('CREATED', 'PENDING', 'AUTHORIZED', 'CAPTURED', 'FAILED', 'CANCELLED', 'REFUNDED', 'PARTIALLY_REFUNDED');

CREATE TABLE "credit_packs" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "description" TEXT,
  "credits" INTEGER NOT NULL,
  "priceInPaise" INTEGER NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'INR',
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "displayOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "credit_packs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "credit_packs_values_check" CHECK ("credits" > 0 AND "priceInPaise" > 0)
);

CREATE TABLE "credit_pack_purchases" (
  "id" TEXT NOT NULL,
  "vendorUserId" TEXT NOT NULL,
  "creditPackId" TEXT NOT NULL,
  "packNameSnapshot" TEXT NOT NULL,
  "creditsSnapshot" INTEGER NOT NULL,
  "priceInPaiseSnapshot" INTEGER NOT NULL,
  "currencySnapshot" TEXT NOT NULL,
  "fulfilledAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "credit_pack_purchases_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "commerce_orders" (
  "id" TEXT NOT NULL,
  "orderNumber" TEXT NOT NULL,
  "buyerUserId" TEXT NOT NULL,
  "purpose" "PaymentPurpose" NOT NULL,
  "status" "CommerceOrderStatus" NOT NULL DEFAULT 'CREATED',
  "subscriptionId" TEXT,
  "creditPackPurchaseId" TEXT,
  "subtotalInPaise" INTEGER NOT NULL,
  "discountInPaise" INTEGER NOT NULL DEFAULT 0,
  "taxInPaise" INTEGER NOT NULL DEFAULT 0,
  "totalInPaise" INTEGER NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'INR',
  "description" TEXT,
  "metadata" JSONB NOT NULL DEFAULT '{}',
  "idempotencyKey" TEXT NOT NULL,
  "paidAt" TIMESTAMP(3),
  "fulfilledAt" TIMESTAMP(3),
  "failedAt" TIMESTAMP(3),
  "cancelledAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "commerce_orders_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "commerce_orders_amounts_check" CHECK ("subtotalInPaise" >= 0 AND "discountInPaise" >= 0 AND "taxInPaise" >= 0 AND "totalInPaise" >= 0)
);

CREATE TABLE "payment_attempts" (
  "id" TEXT NOT NULL,
  "orderId" TEXT NOT NULL,
  "provider" "PaymentProvider" NOT NULL,
  "status" "PaymentAttemptStatus" NOT NULL DEFAULT 'CREATED',
  "amountInPaise" INTEGER NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'INR',
  "providerOrderId" TEXT,
  "providerPaymentId" TEXT,
  "providerSignature" TEXT,
  "failureCode" TEXT,
  "failureMessage" TEXT,
  "providerResponse" JSONB,
  "paidAt" TIMESTAMP(3),
  "failedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "payment_attempts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "payment_webhook_events" (
  "id" TEXT NOT NULL,
  "provider" "PaymentProvider" NOT NULL,
  "providerEventId" TEXT NOT NULL,
  "eventType" TEXT NOT NULL,
  "signature" TEXT,
  "payload" JSONB NOT NULL,
  "processedAt" TIMESTAMP(3),
  "errorMessage" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payment_webhook_events_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "vendor_credit_transactions" ADD COLUMN "creditPackPurchaseId" TEXT;

CREATE UNIQUE INDEX "credit_packs_slug_key" ON "credit_packs"("slug");
CREATE INDEX "credit_packs_isActive_displayOrder_idx" ON "credit_packs"("isActive", "displayOrder");
CREATE INDEX "credit_pack_purchases_vendorUserId_createdAt_idx" ON "credit_pack_purchases"("vendorUserId", "createdAt");
CREATE UNIQUE INDEX "commerce_orders_orderNumber_key" ON "commerce_orders"("orderNumber");
CREATE UNIQUE INDEX "commerce_orders_subscriptionId_key" ON "commerce_orders"("subscriptionId");
CREATE UNIQUE INDEX "commerce_orders_creditPackPurchaseId_key" ON "commerce_orders"("creditPackPurchaseId");
CREATE UNIQUE INDEX "commerce_orders_buyerUserId_purpose_idempotencyKey_key" ON "commerce_orders"("buyerUserId", "purpose", "idempotencyKey");
CREATE INDEX "commerce_orders_buyerUserId_status_createdAt_idx" ON "commerce_orders"("buyerUserId", "status", "createdAt");
CREATE INDEX "commerce_orders_purpose_status_idx" ON "commerce_orders"("purpose", "status");
CREATE UNIQUE INDEX "payment_attempts_providerOrderId_key" ON "payment_attempts"("providerOrderId");
CREATE UNIQUE INDEX "payment_attempts_providerPaymentId_key" ON "payment_attempts"("providerPaymentId");
CREATE INDEX "payment_attempts_orderId_status_idx" ON "payment_attempts"("orderId", "status");
CREATE UNIQUE INDEX "payment_webhook_events_provider_providerEventId_key" ON "payment_webhook_events"("provider", "providerEventId");
CREATE INDEX "payment_webhook_events_processedAt_createdAt_idx" ON "payment_webhook_events"("processedAt", "createdAt");
CREATE UNIQUE INDEX "vendor_credit_transactions_creditPackPurchaseId_key" ON "vendor_credit_transactions"("creditPackPurchaseId");

ALTER TABLE "credit_pack_purchases" ADD CONSTRAINT "credit_pack_purchases_vendorUserId_fkey" FOREIGN KEY ("vendorUserId") REFERENCES "vendor_profiles"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "credit_pack_purchases" ADD CONSTRAINT "credit_pack_purchases_creditPackId_fkey" FOREIGN KEY ("creditPackId") REFERENCES "credit_packs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "commerce_orders" ADD CONSTRAINT "commerce_orders_buyerUserId_fkey" FOREIGN KEY ("buyerUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "commerce_orders" ADD CONSTRAINT "commerce_orders_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "vendor_subscriptions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "commerce_orders" ADD CONSTRAINT "commerce_orders_creditPackPurchaseId_fkey" FOREIGN KEY ("creditPackPurchaseId") REFERENCES "credit_pack_purchases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "payment_attempts" ADD CONSTRAINT "payment_attempts_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "commerce_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vendor_credit_transactions" ADD CONSTRAINT "vendor_credit_transactions_creditPackPurchaseId_fkey" FOREIGN KEY ("creditPackPurchaseId") REFERENCES "credit_pack_purchases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
