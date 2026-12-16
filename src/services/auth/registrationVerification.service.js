import crypto from 'node:crypto';
import { env } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';
import { generateOtp, hashOtp, otpExpiry } from '../../utils/otp.js';
import { hashToken } from '../../utils/jwt.js';
import * as userRepo from '../../repositories/user.repository.js';
import * as verificationRepo from '../../repositories/registrationVerification.repository.js';
import { sendVerificationOtp } from '../mail/index.js';
import {
  normalizeIndianMobile,
  sendPhoneVerificationOtp,
  verifyMsg91AccessToken,
} from '../sms/msg91.provider.js';
import { buildOtpMetadata } from './_helpers.js';

const assertResendAllowed = async ({ channel, identifier }) => {
  const active = await verificationRepo.findLatestActive({ channel, identifier });
  if (!active) return;
  const cooldownMs = env.OTP_RESEND_COOLDOWN_SECONDS * 1000;
  const elapsed = Date.now() - new Date(active.createdAt).getTime();
  if (elapsed < cooldownMs) {
    const retryAfter = Math.ceil((cooldownMs - elapsed) / 1000);
    throw new ApiError(429, `Please wait ${retryAfter}s before requesting another code.`, {
      code: 'OTP_RESEND_COOLDOWN', retryAfter,
    });
  }
};

const createAndSendChallenge = async ({ channel, identifier, deliver }) => {
  await assertResendAllowed({ channel, identifier });
  await verificationRepo.invalidatePending({ channel, identifier });

  const code = generateOtp();
  const sentAt = new Date();
  const challenge = await verificationRepo.create({
    channel,
    identifier,
    codeHash: hashOtp(code),
    expiresAt: otpExpiry(),
  });

  try {
    await deliver(code);
  } catch (error) {
    await verificationRepo.invalidate(challenge.id);
    console.error(`[auth] Failed to send pre-registration ${channel} OTP:`, error?.message);
    throw ApiError.internal(`We could not send the ${channel.toLowerCase()} verification code. Please try again.`);
  }

  return { otp: buildOtpMetadata({ createdAt: sentAt }) };
};

export const sendRegistrationEmailOtp = async ({ email, firstName }) => {
  if (await userRepo.userExistsByEmail(email)) {
    throw ApiError.conflict('An account with this email already exists.');
  }
  return createAndSendChallenge({
    channel: 'EMAIL',
    identifier: email,
    deliver: (code) => sendVerificationOtp({ to: email, firstName, code }),
  });
};

export const sendRegistrationPhoneOtp = async ({ phone }) => {
  if (await userRepo.userExistsByPhone(phone)) {
    throw ApiError.conflict('An account with this phone number already exists.');
  }
  return createAndSendChallenge({
    channel: 'PHONE',
    identifier: phone,
    deliver: (code) => sendPhoneVerificationOtp({ phone, code }),
  });
};

const verifyChallenge = async ({ channel, identifier, otp }) => {
  const challenge = await verificationRepo.findLatestActive({ channel, identifier });
  if (!challenge) throw ApiError.unauthorized('Verification code has expired. Please request a new one.');
  if (challenge.attempts >= env.OTP_MAX_ATTEMPTS) {
    await verificationRepo.invalidate(challenge.id);
    throw ApiError.unauthorized('Too many incorrect attempts. Please request a new verification code.');
  }
  if (hashOtp(otp) !== challenge.codeHash) {
    await verificationRepo.incrementAttempts(challenge.id);
    throw ApiError.unauthorized('Invalid verification code.');
  }

  const token = crypto.randomBytes(32).toString('base64url');
  const tokenExpiresAt = new Date(
    Date.now() + env.REGISTRATION_VERIFICATION_TOKEN_TTL_MINUTES * 60 * 1000,
  );
  await verificationRepo.markVerified({
    id: challenge.id,
    tokenHash: hashToken(token),
    tokenExpiresAt,
  });
  return { verificationToken: token, expiresAt: tokenExpiresAt.toISOString() };
};

export const verifyRegistrationEmailOtp = ({ email, otp }) =>
  verifyChallenge({ channel: 'EMAIL', identifier: email, otp });

export const verifyRegistrationPhoneOtp = ({ phone, otp }) =>
  verifyChallenge({ channel: 'PHONE', identifier: phone, otp });

export const validateRegistrationTokens = async ({
  email, phone, emailVerificationToken, phoneVerificationToken,
}) => {
  const emailVerification = await verificationRepo.findUsableToken({
    tokenHash: hashToken(emailVerificationToken), channel: 'EMAIL', identifier: email,
  });
  if (!emailVerification) {
    throw ApiError.unauthorized('Email verification token is invalid or expired.');
  }

  const submittedPhone = normalizeIndianMobile(phone);
  const verifiedPhone = await verifyMsg91AccessToken(phoneVerificationToken);
  if (verifiedPhone !== submittedPhone) {
    throw ApiError.badRequest(
      'The verified mobile number does not match the registration number.',
      { code: 'PHONE_VERIFICATION_MISMATCH' },
    );
  }

  return { emailVerification, verifiedPhone };
};

export const consumeRegistrationTokens = async (verifications) => {
  const result = await verificationRepo.consumeTokens([verifications.emailVerification.id]);
  if (result.count !== 1) {
    throw ApiError.conflict('A registration verification token has already been used.');
  }
};
