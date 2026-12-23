import prisma from '../config/db.js';

const orderInclude = {
  attempts: { orderBy: { createdAt: 'desc' } },
  subscription: { include: { plan: true, categories: { include: { category: true } } } },
  creditPackPurchase: { include: { creditPack: true } },
};

const checkoutOrderSelect = {
  id: true,
  orderNumber: true,
  purpose: true,
  status: true,
  totalInPaise: true,
  currency: true,
  attempts: {
    orderBy: { createdAt: 'desc' },
    take: 1,
    select: {
      id: true,
      provider: true,
      status: true,
      providerOrderId: true,
    },
  },
};

export const listActiveCreditPacks = () => prisma.creditPack.findMany({
  where: { isActive: true }, orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
});
export const listCreditPacks = () => prisma.creditPack.findMany({ orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }] });
export const findCreditPack = (id) => prisma.creditPack.findUnique({ where: { id } });
export const createCreditPack = (data) => prisma.creditPack.create({ data });
export const updateCreditPack = (id, data) => prisma.creditPack.update({ where: { id }, data });

export const findOrderForBuyer = (id, buyerUserId) => prisma.commerceOrder.findFirst({
  where: { id, buyerUserId }, include: orderInclude,
});
export const findOrder = (id) => prisma.commerceOrder.findUnique({ where: { id }, include: orderInclude });
export const findOrderBySubscription = (subscriptionId) => prisma.commerceOrder.findUnique({ where: { subscriptionId }, include: orderInclude });
export const listOrdersForBuyer = (buyerUserId) => prisma.commerceOrder.findMany({
  where: { buyerUserId }, include: { attempts: { orderBy: { createdAt: 'desc' }, take: 1 } }, orderBy: { createdAt: 'desc' },
});

export const createSubscriptionOrder = ({ vendorUserId, plan, autoRenew, idempotencyKey, orderNumber }) =>
  prisma.$transaction(async (tx) => {
    const existing = await tx.commerceOrder.findUnique({
      where: { buyerUserId_purpose_idempotencyKey: { buyerUserId: vendorUserId, purpose: 'VENDOR_SUBSCRIPTION', idempotencyKey } },
      select: checkoutOrderSelect,
    });
    if (existing) return { order: existing, reused: true };

    const subscription = await tx.vendorSubscription.create({
      data: {
        vendorUserId, planId: plan.id, autoRenew,
        planNameSnapshot: plan.name, salePriceInPaiseSnapshot: plan.salePriceInPaise,
        offerPriceInPaiseSnapshot: plan.offerPriceInPaise, currencySnapshot: plan.currency,
        includedCreditsSnapshot: plan.includedCredits, maxPackagesSnapshot: plan.maxPackages,
        maxJobPostsSnapshot: plan.maxJobPosts, jobPortalAccessSnapshot: plan.jobPortalAccess,
        directLeadPriceCreditsSnapshot: plan.directLeadPriceCredits, durationDaysSnapshot: plan.durationDays,
        categories: { create: plan.categories.map(({ categoryId }) => ({ categoryId })) },
        payments: { create: { amountInPaise: plan.offerPriceInPaise ?? plan.salePriceInPaise, currency: plan.currency } },
      },
    });
    const total = plan.offerPriceInPaise ?? plan.salePriceInPaise;
    const order = await tx.commerceOrder.create({
      data: {
        orderNumber, buyerUserId: vendorUserId, purpose: 'VENDOR_SUBSCRIPTION', subscriptionId: subscription.id,
        subtotalInPaise: plan.salePriceInPaise, discountInPaise: plan.salePriceInPaise - total,
        totalInPaise: total, currency: plan.currency, description: `Subscription: ${plan.name}`,
        metadata: { planId: plan.id, autoRenew }, idempotencyKey,
      },
      select: checkoutOrderSelect,
    });
    return { order, reused: false };
  }, { isolationLevel: 'Serializable' });

export const createCreditOrder = ({ vendorUserId, pack, idempotencyKey, orderNumber }) =>
  prisma.$transaction(async (tx) => {
    const existing = await tx.commerceOrder.findUnique({
      where: { buyerUserId_purpose_idempotencyKey: { buyerUserId: vendorUserId, purpose: 'CREDIT_TOPUP', idempotencyKey } },
      select: checkoutOrderSelect,
    });
    if (existing) return { order: existing, reused: true };
    const purchase = await tx.creditPackPurchase.create({
      data: {
        vendorUserId, creditPackId: pack.id, packNameSnapshot: pack.name, creditsSnapshot: pack.credits,
        priceInPaiseSnapshot: pack.priceInPaise, currencySnapshot: pack.currency,
      },
    });
    const order = await tx.commerceOrder.create({
      data: {
        orderNumber, buyerUserId: vendorUserId, purpose: 'CREDIT_TOPUP', creditPackPurchaseId: purchase.id,
        subtotalInPaise: pack.priceInPaise, totalInPaise: pack.priceInPaise, currency: pack.currency,
        description: `Credit pack: ${pack.name}`, metadata: { creditPackId: pack.id, credits: pack.credits }, idempotencyKey,
      }, select: checkoutOrderSelect,
    });
    return { order, reused: false };
  }, { isolationLevel: 'Serializable' });

export const createAttempt = ({ orderId, provider, providerOrder }) => prisma.$transaction(async (tx) => {
  const attempt = await tx.paymentAttempt.create({
    data: {
      orderId, provider, status: 'PENDING', providerOrderId: providerOrder.id,
      amountInPaise: providerOrder.amount, currency: providerOrder.currency,
      providerResponse: providerOrder,
    },
  });
  await tx.commerceOrder.update({ where: { id: orderId }, data: { status: 'PAYMENT_PENDING' } });
  return attempt;
});

export const markAttemptFailed = async ({ providerOrderId, code, message, response }) => {
  const attempt = await prisma.paymentAttempt.findUnique({
    where: { providerOrderId },
    include: { order: { select: { id: true, orderNumber: true, buyerUserId: true, purpose: true } } },
  });
  if (!attempt || ['CAPTURED', 'REFUNDED'].includes(attempt.status)) return null;
  if (attempt.status === 'FAILED') return { alreadyFailed: true, order: attempt.order };
  await prisma.$transaction([
    prisma.paymentAttempt.update({ where: { id: attempt.id }, data: { status: 'FAILED', failedAt: new Date(), failureCode: code, failureMessage: message, providerResponse: response } }),
    prisma.commerceOrder.update({ where: { id: attempt.orderId }, data: { status: 'PAYMENT_FAILED', failedAt: new Date() } }),
  ]);
  return { failed: true, order: attempt.order };
};

export const recordWebhook = ({ provider, providerEventId, eventType, signature, payload }) => prisma.paymentWebhookEvent.upsert({
  where: { provider_providerEventId: { provider, providerEventId } },
  create: { provider, providerEventId, eventType, signature, payload },
  update: {},
});
export const markWebhookProcessed = (id, errorMessage = null) => prisma.paymentWebhookEvent.update({
  where: { id }, data: errorMessage ? { errorMessage } : { processedAt: new Date(), errorMessage: null },
});

export const fulfillCapturedPayment = ({ providerOrderId, providerPaymentId, signature, providerResponse, capturedAmount, capturedCurrency }) =>
  prisma.$transaction(async (tx) => {
    const attempt = await tx.paymentAttempt.findUnique({
      where: { providerOrderId }, include: { order: { include: { subscription: { include: { payments: true } }, creditPackPurchase: true } } },
    });
    if (!attempt) return { notFound: true };
    if (attempt.order.totalInPaise !== attempt.amountInPaise || attempt.order.currency !== attempt.currency
      || (capturedAmount != null && capturedAmount !== attempt.amountInPaise)
      || (capturedCurrency && capturedCurrency !== attempt.currency)) return { mismatch: true };
    if (attempt.order.status === 'FULFILLED') return { orderId: attempt.orderId, alreadyFulfilled: true };

    const now = new Date();
    await tx.paymentAttempt.update({ where: { id: attempt.id }, data: {
      status: 'CAPTURED', providerPaymentId, providerSignature: signature, paidAt: now, providerResponse,
    } });
    await tx.commerceOrder.update({ where: { id: attempt.orderId }, data: { status: 'PAID', paidAt: now, failedAt: null } });

    if (attempt.order.purpose === 'VENDOR_SUBSCRIPTION') {
      const subscription = attempt.order.subscription;
      if (!subscription || subscription.status !== 'PENDING_PAYMENT') return { invalidReference: true };
      await tx.vendorSubscription.updateMany({
        where: { vendorUserId: subscription.vendorUserId, status: 'ACTIVE', id: { not: subscription.id } },
        data: { status: 'CANCELLED', cancelledAt: now, cancellationReason: 'Replaced by a new subscription.' },
      });
      const legacyPayment = subscription.payments[0];
      if (legacyPayment) await tx.subscriptionPayment.update({ where: { id: legacyPayment.id }, data: {
        status: 'PAID', provider: attempt.provider, providerOrderId, providerPaymentId, paidAt: now, providerResponse,
      } });
      if (subscription.includedCreditsSnapshot > 0) {
        await tx.vendorProfile.update({ where: { userId: subscription.vendorUserId }, data: { creditBalance: { increment: subscription.includedCreditsSnapshot } } });
        const wallet = await tx.vendorProfile.findUnique({ where: { userId: subscription.vendorUserId }, select: { creditBalance: true } });
        await tx.vendorCreditTransaction.create({ data: {
          vendorUserId: subscription.vendorUserId, subscriptionId: subscription.id, type: 'SUBSCRIPTION_CREDIT',
          amount: subscription.includedCreditsSnapshot, balanceAfter: wallet.creditBalance,
          description: `Credits included with ${subscription.planNameSnapshot}`,
        } });
      }
      await tx.vendorSubscription.update({ where: { id: subscription.id }, data: {
        status: 'ACTIVE', startsAt: now, expiresAt: new Date(now.getTime() + subscription.durationDaysSnapshot * 86400000),
      } });
    } else if (attempt.order.purpose === 'CREDIT_TOPUP') {
      const purchase = attempt.order.creditPackPurchase;
      if (!purchase || purchase.fulfilledAt) return { invalidReference: true };
      await tx.vendorProfile.update({ where: { userId: purchase.vendorUserId }, data: { creditBalance: { increment: purchase.creditsSnapshot } } });
      const wallet = await tx.vendorProfile.findUnique({ where: { userId: purchase.vendorUserId }, select: { creditBalance: true } });
      await tx.vendorCreditTransaction.create({ data: {
        vendorUserId: purchase.vendorUserId, creditPackPurchaseId: purchase.id, type: 'PURCHASE', amount: purchase.creditsSnapshot,
        balanceAfter: wallet.creditBalance, description: `Purchased ${purchase.packNameSnapshot}`,
      } });
      await tx.creditPackPurchase.update({ where: { id: purchase.id }, data: { fulfilledAt: now } });
    }
    const order = await tx.commerceOrder.update({ where: { id: attempt.orderId }, data: { status: 'FULFILLED', fulfilledAt: now } });
    return {
      orderId: order.id,
      orderNumber: attempt.order.orderNumber,
      buyerUserId: attempt.order.buyerUserId,
      purpose: attempt.order.purpose,
      status: order.status,
      fulfilled: true,
    };
  }, { isolationLevel: 'Serializable' });
