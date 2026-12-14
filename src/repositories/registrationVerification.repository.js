import prisma from '../config/db.js';

export const invalidatePending = ({ channel, identifier }) =>
  prisma.registrationVerification.updateMany({
    where: { channel, identifier, consumedAt: null },
    data: { consumedAt: new Date() },
  });

export const create = (data) => prisma.registrationVerification.create({ data });

export const findLatestActive = ({ channel, identifier }) =>
  prisma.registrationVerification.findFirst({
    where: {
      channel,
      identifier,
      verifiedAt: null,
      consumedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: 'desc' },
  });

export const incrementAttempts = (id) => prisma.registrationVerification.update({
  where: { id }, data: { attempts: { increment: 1 } },
});

export const invalidate = (id) => prisma.registrationVerification.update({
  where: { id }, data: { consumedAt: new Date() },
});

export const markVerified = ({ id, tokenHash, tokenExpiresAt }) =>
  prisma.registrationVerification.update({
    where: { id },
    data: { verifiedAt: new Date(), tokenHash, tokenExpiresAt },
  });

export const findUsableToken = ({ tokenHash, channel, identifier }) =>
  prisma.registrationVerification.findFirst({
    where: {
      tokenHash,
      channel,
      identifier,
      verifiedAt: { not: null },
      consumedAt: null,
      tokenExpiresAt: { gt: new Date() },
    },
  });

export const consumeTokens = (ids) => prisma.registrationVerification.updateMany({
  where: { id: { in: ids }, consumedAt: null },
  data: { consumedAt: new Date() },
});
