import crypto from 'crypto';
import { env } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';
import * as subscriptionRepo from '../../repositories/subscription.repository.js';
import * as repo from '../../repositories/payment.repository.js';
import { getPaymentProvider } from './providers/index.js';
import { notifySafely } from '../notification/index.js';

const slugify = (value) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
const orderNumber = () => `IMM-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
const idempotency = (key) => key || crypto.randomUUID();

const notifyPaymentSucceeded = (result) => {
  if (!result?.fulfilled || !result.buyerUserId) return Promise.resolve(null);
  const isSubscription = result.purpose === 'VENDOR_SUBSCRIPTION';
  return notifySafely({
    userId: result.buyerUserId,
    type: 'PAYMENT_STATUS_CHANGED',
    title: isSubscription ? 'Subscription activated' : 'Credits added',
    message: isSubscription
      ? 'Your Immify vendor subscription is now active.'
      : 'Your purchased credits have been added to your Immify wallet.',
    actionUrl: `/vendor/payments/${result.orderId}`,
    metadata: {
      orderId: result.orderId,
      orderNumber: result.orderNumber,
      purpose: result.purpose,
      status: result.status,
    },
  });
};

const notifyPaymentFailed = (result, failureMessage) => {
  if (!result?.failed || !result.order?.buyerUserId) return Promise.resolve(null);
  const isSubscription = result.order.purpose === 'VENDOR_SUBSCRIPTION';
  return notifySafely({
    userId: result.order.buyerUserId,
    type: 'PAYMENT_STATUS_CHANGED',
    title: isSubscription ? 'Subscription payment failed' : 'Credit purchase failed',
    message: failureMessage || (isSubscription
      ? 'Your subscription payment could not be completed. Please try again.'
      : 'Your credit purchase could not be completed. Please try again.'),
    actionUrl: `/vendor/payments/${result.order.id}`,
    metadata: {
      orderId: result.order.id,
      orderNumber: result.order.orderNumber,
      purpose: result.order.purpose,
      status: 'PAYMENT_FAILED',
    },
  });
};

const publicOrder = (order) => ({
  id: order.id, orderNumber: order.orderNumber, purpose: order.purpose, status: order.status,
  subtotalInPaise: order.subtotalInPaise, discountInPaise: order.discountInPaise,
  taxInPaise: order.taxInPaise, totalInPaise: order.totalInPaise, currency: order.currency,
  description: order.description, paidAt: order.paidAt, fulfilledAt: order.fulfilledAt, createdAt: order.createdAt,
  latestAttempt: order.attempts?.[0] ? {
    id: order.attempts[0].id, provider: order.attempts[0].provider, status: order.attempts[0].status,
    providerOrderId: order.attempts[0].providerOrderId, createdAt: order.attempts[0].createdAt,
  } : null,
});

const existingCheckout = (order) => {
  const attempt = order.attempts?.[0];
  if (!attempt || order.status === 'FULFILLED') return { order: publicOrder(order), paymentRequired: false, reused: true };
  const provider = getPaymentProvider(attempt.provider);
  return { order: publicOrder(order), paymentRequired: true, reused: true, checkout: {
    provider: attempt.provider, publicKey: provider.publicKey, providerOrderId: attempt.providerOrderId,
    amountInPaise: order.totalInPaise, currency: order.currency,
  } };
};

const initiateProviderAttempt = async (order) => {
  if (['FULFILLED', 'PAID'].includes(order.status)) return { order: publicOrder(order), paymentRequired: false };
  const provider = getPaymentProvider();
  const providerOrder = await provider.createOrder({
    orderId: order.id, orderNumber: order.orderNumber, amountInPaise: order.totalInPaise,
    currency: order.currency, notes: { purpose: order.purpose },
  });
  const attempt = await repo.createAttempt({ orderId: order.id, provider: provider.name, providerOrder });
  return {
    order: { ...publicOrder(order), status: 'PAYMENT_PENDING', latestAttempt: {
      id: attempt.id, provider: attempt.provider, status: attempt.status, providerOrderId: attempt.providerOrderId,
    } },
    paymentRequired: true,
    checkout: { provider: provider.name, publicKey: provider.publicKey, providerOrderId: attempt.providerOrderId,
      amountInPaise: order.totalInPaise, currency: order.currency },
  };
};

export const checkoutSubscription = async ({ vendorUserId, payload }) => {
  const eligibility = await subscriptionRepo.findVendorEligibility(vendorUserId);
  if (!eligibility?.user.isActive || eligibility.kycStatus !== 'APPROVED') {
    throw ApiError.forbidden('An active, KYC-approved vendor account is required to purchase a subscription.');
  }
  const plan = await subscriptionRepo.findPlan(payload.planId);
  if (!plan || plan.status !== 'ACTIVE') throw ApiError.notFound('Active subscription plan not found.');
  const current = await subscriptionRepo.getActiveSubscription(vendorUserId);
  if (current?.planId === plan.id) throw ApiError.conflict('This is already your current active subscription plan.', { code: 'PLAN_ALREADY_ACTIVE' });
  const result = await repo.createSubscriptionOrder({
    vendorUserId, plan, autoRenew: payload.autoRenew, idempotencyKey: idempotency(payload.idempotencyKey), orderNumber: orderNumber(),
  });
  if (result.reused && result.order.attempts.length) return existingCheckout(result.order);
  return initiateProviderAttempt(result.order);
};

export const listCreditPacks = () => repo.listActiveCreditPacks();
export const checkoutCredits = async ({ vendorUserId, payload }) => {
  const eligibility = await subscriptionRepo.findVendorEligibility(vendorUserId);
  if (!eligibility?.user.isActive || eligibility.kycStatus !== 'APPROVED') throw ApiError.forbidden('An active, KYC-approved vendor account is required.');
  const pack = await repo.findCreditPack(payload.creditPackId);
  if (!pack || !pack.isActive) throw ApiError.notFound('Active credit pack not found.');
  const result = await repo.createCreditOrder({ vendorUserId, pack, idempotencyKey: idempotency(payload.idempotencyKey), orderNumber: orderNumber() });
  if (result.reused && result.order.attempts.length) return existingCheckout(result.order);
  return initiateProviderAttempt(result.order);
};

export const getMyOrder = async ({ buyerUserId, orderId }) => {
  const order = await repo.findOrderForBuyer(orderId, buyerUserId);
  if (!order) throw ApiError.notFound('Payment order not found.');
  return publicOrder(order);
};
export const listMyOrders = async (buyerUserId) => (await repo.listOrdersForBuyer(buyerUserId)).map(publicOrder);

export const retryOrder = async ({ buyerUserId, orderId }) => {
  const order = await repo.findOrderForBuyer(orderId, buyerUserId);
  if (!order) throw ApiError.notFound('Payment order not found.');
  if (!['CREATED', 'PAYMENT_PENDING', 'PAYMENT_FAILED'].includes(order.status)) throw ApiError.conflict('This payment order cannot be retried.');
  return initiateProviderAttempt(order);
};

export const verifyCheckout = async ({ buyerUserId, orderId, payload }) => {
  const order = await repo.findOrderForBuyer(orderId, buyerUserId);
  if (!order) throw ApiError.notFound('Payment order not found.');
  if (order.status === 'FULFILLED') return { orderId, status: 'FULFILLED', alreadyFulfilled: true };
  const attempt = order.attempts[0];
  if (!attempt) throw ApiError.conflict('No payment attempt exists for this order.');
  const provider = getPaymentProvider(attempt.provider);
  const valid = provider.verifyCheckoutSignature({
    providerOrderId: attempt.providerOrderId, providerPaymentId: payload.providerPaymentId, signature: payload.signature,
  });
  if (!valid) throw ApiError.badRequest('Invalid payment signature.');
  const providerPayment = await provider.fetchPayment({
    providerPaymentId: payload.providerPaymentId, providerOrderId: attempt.providerOrderId,
    amountInPaise: attempt.amountInPaise, currency: attempt.currency,
  });
  if (providerPayment.order_id !== attempt.providerOrderId || providerPayment.status !== 'captured'
    || providerPayment.amount !== attempt.amountInPaise || providerPayment.currency !== attempt.currency) {
    throw ApiError.conflict('The provider payment is not captured or does not match this order.');
  }
  const result = await repo.fulfillCapturedPayment({
    providerOrderId: attempt.providerOrderId, providerPaymentId: payload.providerPaymentId,
    signature: payload.signature, providerResponse: providerPayment,
    capturedAmount: providerPayment.amount, capturedCurrency: providerPayment.currency,
  });
  if (result.mismatch || result.invalidReference) throw ApiError.conflict('Payment could not be applied to this order.');
  await notifyPaymentSucceeded(result);
  return result;
};

export const handleWebhook = async ({ providerName, rawBody, signature, providerEventId, payload }) => {
  const normalized = providerName.toUpperCase();
  const provider = getPaymentProvider(normalized);
  if (!provider) throw ApiError.notFound('Payment provider not supported.');
  if (normalized !== env.PAYMENT_PROVIDER) throw ApiError.badRequest('This payment provider is not configured.');
  if (!rawBody || !provider.verifyWebhookSignature({ rawBody, signature, secret: env.PAYMENT_WEBHOOK_SECRET })) {
    throw ApiError.unauthorized('Invalid webhook signature.');
  }
  const eventId = providerEventId || payload.id || payload.event_id || crypto.createHash('sha256').update(rawBody).digest('hex');
  const event = await repo.recordWebhook({ provider: normalized, providerEventId: eventId, eventType: payload.event || 'unknown', signature, payload });
  if (event.processedAt) return { accepted: true, duplicate: true };
  try {
    if (payload.event === 'payment.captured') {
      const payment = payload.payload?.payment?.entity;
      const result = await repo.fulfillCapturedPayment({
        providerOrderId: payment?.order_id, providerPaymentId: payment?.id, signature, providerResponse: payment,
        capturedAmount: payment?.amount, capturedCurrency: payment?.currency,
      });
      // A Razorpay account can serve several websites. Events for orders that
      // were not created by Immify are valid account events and must receive a
      // 2xx response, otherwise Razorpay will keep retrying this endpoint.
      if (result.notFound) {
        await repo.markWebhookProcessed(event.id);
        return { accepted: true, ignored: true, reason: 'ORDER_NOT_OWNED_BY_IMMIFY' };
      }
      if (result.mismatch || result.invalidReference) throw new Error('Webhook payment does not match the Immify order.');
      await notifyPaymentSucceeded(result);
    } else if (payload.event === 'payment.failed') {
      const payment = payload.payload?.payment?.entity;
      const result = await repo.markAttemptFailed({ providerOrderId: payment?.order_id, code: payment?.error_code, message: payment?.error_description, response: payment });
      await notifyPaymentFailed(result, payment?.error_description);
    }
    await repo.markWebhookProcessed(event.id);
    return { accepted: true };
  } catch (error) {
    await repo.markWebhookProcessed(event.id, error.message);
    throw error;
  }
};

export const confirmManualSubscriptionPayment = async ({ subscriptionId, providerPaymentId }) => {
  const order = await repo.findOrderBySubscription(subscriptionId);
  if (!order) return null;
  if (order.status === 'FULFILLED') return { orderId: order.id, alreadyFulfilled: true };
  const providerOrder = { id: `manual_${order.id}_${Date.now()}`, amount: order.totalInPaise, currency: order.currency, status: 'captured' };
  const attempt = await repo.createAttempt({ orderId: order.id, provider: 'MANUAL', providerOrder });
  const result = await repo.fulfillCapturedPayment({
    providerOrderId: attempt.providerOrderId, providerPaymentId, providerResponse: { source: 'SUPER_ADMIN_CONFIRMATION' },
    capturedAmount: order.totalInPaise, capturedCurrency: order.currency,
  });
  await notifyPaymentSucceeded(result);
  return result;
};

export const listAdminCreditPacks = () => repo.listCreditPacks();
export const getAdminCreditPack = async (id) => {
  const pack = await repo.findCreditPack(id);
  if (!pack) throw ApiError.notFound('Credit pack not found.');
  return pack;
};
export const createCreditPack = (payload) => repo.createCreditPack({ ...payload, slug: slugify(payload.name) });
export const updateCreditPack = async ({ id, payload }) => {
  const pack = await repo.findCreditPack(id);
  if (!pack) throw ApiError.notFound('Credit pack not found.');
  return repo.updateCreditPack(id, { ...payload, ...(payload.name && { slug: slugify(payload.name) }) });
};
export const deactivateCreditPack = async (id) => {
  await getAdminCreditPack(id);
  return repo.updateCreditPack(id, { isActive: false });
};
