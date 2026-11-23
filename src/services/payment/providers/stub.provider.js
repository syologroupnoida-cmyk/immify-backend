import crypto from 'crypto';

export const name = 'STUB';
export const publicKey = 'stub_public_key';

export const createOrder = async ({ orderId, amountInPaise, currency }) => ({
  id: `stub_${orderId}`,
  amount: amountInPaise,
  currency,
  status: 'created',
});

export const verifyCheckoutSignature = ({ signature }) => signature === 'STUB_OK';
export const fetchPayment = async ({ providerPaymentId, providerOrderId, amountInPaise, currency }) => ({
  id: providerPaymentId, order_id: providerOrderId, amount: amountInPaise, currency, status: 'captured',
});
export const verifyWebhookSignature = ({ rawBody, signature, secret }) => {
  if (!secret) return signature === 'STUB_OK';
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  return signature?.length === expected.length && crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
};
