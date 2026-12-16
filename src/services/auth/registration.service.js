import { hashPassword } from '../../utils/password.js';
import * as userRepo from '../../repositories/user.repository.js';
import {
  sanitizeUser,
  assertEmailAndPhoneAvailable,
} from './_helpers.js';
import { VENDOR_JOINING_BONUS_CREDITS } from '../../repositories/user.repository.js';
import {
  validateRegistrationTokens,
  consumeRegistrationTokens,
} from './registrationVerification.service.js';

export const registerCustomer = async ({
  firstName, lastName, email, phone, password,
  emailVerificationToken, phoneVerificationToken,
}) => {
  await assertEmailAndPhoneAvailable({ email, phone });
  const verifications = await validateRegistrationTokens({
    email, phone, emailVerificationToken, phoneVerificationToken,
  });
  await consumeRegistrationTokens(verifications);
  const passwordHash = await hashPassword(password);

  const user = await userRepo.createCustomer({
    firstName,
    lastName,
    email,
    phone: verifications.verifiedPhone,
    password: passwordHash,
  });

  return {
    user: sanitizeUser(user),
    emailVerificationRequired: false,
    phoneVerificationRequired: false,
  };
};

export const registerAgent = async ({
  firstName,
  lastName,
  email,
  phone,
  password,
  emailVerificationToken,
  phoneVerificationToken,
  vendorType = 'CONSULTANCY',
}) => {
  await assertEmailAndPhoneAvailable({ email, phone });
  const verifications = await validateRegistrationTokens({
    email, phone, emailVerificationToken, phoneVerificationToken,
  });
  await consumeRegistrationTokens(verifications);
  const passwordHash = await hashPassword(password);

  const user = await userRepo.createAgent({
    firstName,
    lastName,
    email,
    phone: verifications.verifiedPhone,
    password: passwordHash,
    vendorType,
  });

  // sanitizeUser needs the vendorProfile fields (vendorType + kycStatus) to
  // include them in the response — pass them here since we just created it.
  return {
    user: sanitizeUser(user, {
      vendorProfile: {
        vendorType,
        kycStatus: 'PENDING',
        creditBalance: VENDOR_JOINING_BONUS_CREDITS,
      },
    }),
    joiningBonusCredits: VENDOR_JOINING_BONUS_CREDITS,
    emailVerificationRequired: false,
    phoneVerificationRequired: false,
  };
};
