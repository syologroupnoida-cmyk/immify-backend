import { env } from '../../config/env.js';

const normalizeMobile = (phone) => {
  const digits = String(phone).replace(/\D/g, '');
  return digits.length === 10 ? `${env.MSG91_COUNTRY_CODE}${digits}` : digits;
};

export const sendPhoneVerificationOtp = async ({ phone, code }) => {
  if (!env.MSG91_AUTH_KEY || !env.MSG91_TEMPLATE_ID) {
    throw new Error('MSG91 is not configured. Set MSG91_AUTH_KEY and MSG91_TEMPLATE_ID.');
  }

  const url = new URL(`${env.MSG91_BASE_URL}/otp`);
  url.searchParams.set('template_id', env.MSG91_TEMPLATE_ID);
  url.searchParams.set('mobile', normalizeMobile(phone));
  url.searchParams.set('otp', code);
  url.searchParams.set('otp_length', String(env.OTP_LENGTH));
  url.searchParams.set('otp_expiry', String(env.OTP_TTL_MINUTES));
  url.searchParams.set('realTimeResponse', '1');

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      authkey: env.MSG91_AUTH_KEY,
      'content-type': 'application/json',
    },
    body: '{}',
    signal: AbortSignal.timeout(env.MSG91_TIMEOUT_MS),
  });

  let payload;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok || payload?.type !== 'success') {
    const error = new Error(payload?.message || `MSG91 request failed with status ${response.status}.`);
    error.status = response.status;
    throw error;
  }

  return { requestId: payload.request_id ?? payload.requestId ?? null };
};
