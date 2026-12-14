import { hashOtp } from '../../utils/otp.js';
import { ApiError } from '../../utils/ApiError.js';
import { env } from '../../config/env.js';
import * as userRepo from '../../repositories/user.repository.js';
import * as otpRepo from '../../repositories/emailOtp.repository.js';
import {
  sanitizeUser,
  issueAndSendPhoneVerificationOtp,
  buildOtpMetadata,
} from './_helpers.js';

export const verifyPhoneWithOtp = async ({ phone, otp }) => {
  const user = await userRepo.findUserByPhone(phone);
  if (!user) throw ApiError.unauthorized('Invalid mobile number or code.');
  if (user.phoneVerifiedAt) {
    return { user: sanitizeUser(user), alreadyVerified: true };
  }

  const active = await otpRepo.findLatestActiveOtp({
    userId: user.id,
    purpose: 'PHONE_VERIFICATION',
  });
  if (!active) {
    throw ApiError.unauthorized('Verification code has expired. Please request a new one.');
  }
  if (active.attempts >= env.OTP_MAX_ATTEMPTS) {
    await otpRepo.consumeOtp(active.id);
    throw ApiError.unauthorized('Too many incorrect attempts. Please request a new verification code.');
  }
  if (hashOtp(otp) !== active.codeHash) {
    await otpRepo.incrementOtpAttempts(active.id);
    throw ApiError.unauthorized('Invalid verification code.');
  }

  await otpRepo.consumeOtp(active.id);
  const updated = await userRepo.markPhoneVerified(user.id);
  return { user: sanitizeUser(updated), alreadyVerified: false };
};

export const resendPhoneVerificationOtp = async ({ phone }) => {
  const user = await userRepo.findUserByPhone(phone);
  const message = 'If an account exists for that mobile number, a verification code has been sent.';
  if (!user || user.phoneVerifiedAt || !user.isActive) {
    return { message, otp: buildOtpMetadata() };
  }

  const active = await otpRepo.findLatestActiveOtp({
    userId: user.id,
    purpose: 'PHONE_VERIFICATION',
  });
  const cooldownMs = env.OTP_RESEND_COOLDOWN_SECONDS * 1000;
  if (active) {
    const elapsed = Date.now() - new Date(active.createdAt).getTime();
    if (elapsed < cooldownMs) {
      const retryAfter = Math.ceil((cooldownMs - elapsed) / 1000);
      throw new ApiError(429, `Please wait ${retryAfter}s before requesting another code.`, {
        code: 'OTP_RESEND_COOLDOWN', retryAfter,
      });
    }
  }

  return { message, otp: await issueAndSendPhoneVerificationOtp(user) };
};
