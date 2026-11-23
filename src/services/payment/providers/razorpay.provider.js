import crypto from 'crypto';
import { env } from '../../../config/env.js';
import { ApiError } from '../../../utils/ApiError.js';

export const name = 'RAZORPAY';
export const publicKey = env.RAZORPAY_KEY_ID;

const request = async (path, options) => {
  const auth = Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString('base64');
  const response = await fetch(`${env.RAZORPAY_BASE_URL}${path}`, {
    ...options,
    headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json', ...options?.headers },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw ApiError.internal('Payment provider request failed.', { provider: name, status: response.status });
  return body;
};

export const createOrder = ({ orderId, orderNumber, amountInPaise, currency, notes }) => request('/orders', {
  method: 'POST',
  body: JSON.stringify({ amount: amountInPaise, currency, receipt: orderNumber, notes: { commerceOrderId: orderId, ...notes } }),
});

export const fetchPayment = ({ providerPaymentId }) => request(`/payments/${encodeURIComponent(providerPaymentId)}`, { method: 'GET' });

const safeHmacEqual = (actual, expected) => Boolean(actual)
  && actual.length === expected.length
  && crypto.timingSafeEqual(Buffer.from(actual), Buffer.from(expected));

export const verifyCheckoutSignature = ({ providerOrderId, providerPaymentId, signature }) => {
  const expected = crypto.createHmac('sha256', env.RAZORPAY_KEY_SECRET)
    .update(`${providerOrderId}|${providerPaymentId}`).digest('hex');
  return safeHmacEqual(signature, expected);
};

export const verifyWebhookSignature = ({ rawBody, signature }) => {
  const expected = crypto.createHmac('sha256', env.PAYMENT_WEBHOOK_SECRET).update(rawBody).digest('hex');
  return safeHmacEqual(signature, expected);
};
