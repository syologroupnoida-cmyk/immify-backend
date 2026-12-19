import prisma from '../config/db.js';

const KYC_SELECT = {
  vendorUserId: true,
  companyName: true,
  businessName: true,
  companyType: true,
  companySinceYears: true,
  teamSize: true,
  companyLogoUrl: true,
  country: true,
  officeAddress: true,
  officeCity: true,
  officeState: true,
  destinations: true,
  dailyLeadRequirement: true,
  websiteUrl: true,
  facebookUrl: true,
  instagramUrl: true,
  referralSource: true,
  otherSource: true,
  marketplaceWorked: true,
  agreedTerms: true,
  declaredTrue: true,
  submittedAt: true,
  reviewedAt: true,
  reviewedByAdminId: true,
  rejectionReason: true,
  serviceCategories: {
    select: { category: { select: { id: true, name: true, slug: true } } },
  },
};

// Flatten the `serviceCategories` join rows into a plain `services` array of
// { id, name, slug } — callers shouldn't need to know about the join table.
const mapKycServices = (kyc) => {
  if (!kyc) return kyc;
  const { serviceCategories, ...rest } = kyc;
  return { ...rest, services: (serviceCategories ?? []).map((row) => row.category) };
};

const DOC_SELECT = {
  id: true,
  type: true,
  documentNumber: true,
  documentUrl: true,
  isVerified: true,
  verifiedAt: true,
  verifiedByAdminId: true,
  notes: true,
  createdAt: true,
  updatedAt: true,
};

export const findVendorProfile = async (userId) => {
  const profile = await prisma.vendorProfile.findUnique({
    where: { userId },
    include: {
      kyc: { select: KYC_SELECT },
      documents: { select: DOC_SELECT },
    },
  });
  if (!profile) return profile;
  return { ...profile, kyc: mapKycServices(profile.kyc) };
};

// Lightweight lookup used by login / /auth/me to drive the frontend's
// post-login redirect (KYC page vs dashboard).
export const findVendorKycStatus = async (userId) => {
  return prisma.vendorProfile.findUnique({
    where: { userId },
    select: { kycStatus: true, vendorType: true, creditBalance: true },
  });
};

export const findVendorAccessState = (userId) => prisma.vendorProfile.findUnique({
  where: { userId },
  select: {
    kycStatus: true,
    vendorType: true,
    creditBalance: true,
    user: { select: { isActive: true } },
  },
});

export const saveDocumentForManualReview = ({ vendorUserId, type, number, documentUrl }) =>
  prisma.vendorKycDocument.upsert({
    where: { vendorUserId_type: { vendorUserId, type } },
    create: {
      vendorUserId,
      type,
      documentNumber: number,
      documentUrl,
    },
    update: {
      documentNumber: number,
      documentUrl,
      isVerified: false,
      verifiedAt: null,
      verifiedByAdminId: null,
      notes: null,
      thirdPartyVerified: false,
      thirdPartyProvider: null,
      thirdPartyVerifiedAt: null,
      thirdPartyResponse: null,
    },
    select: DOC_SELECT,
  });

/**
 * Fetch a single KYC document row by (vendorUserId, type). Used by the verify
 * services to check whether a document has already been verified before making
 * an expensive third-party call.
 */
export const findKycDocument = async ({ vendorUserId, type }) => {
  return prisma.vendorKycDocument.findUnique({
    where: { vendorUserId_type: { vendorUserId, type } },
    select: DOC_SELECT,
  });
};

// ---- Per-document verification writes (used by /vendor/kyc/verify/*) ----

/**
 * Upsert a single VendorKycDocument by (vendorUserId, type).
 * Used by the verify endpoints — one row per doc type per vendor.
 */
export const upsertKycDocument = async ({
  vendorUserId,
  type,
  documentNumber,
  documentUrl,
  thirdPartyVerified,
  thirdPartyProvider,
  thirdPartyVerifiedAt,
  thirdPartyResponse,
}) => {
  const createData = {
    documentNumber: documentNumber ?? null,
    documentUrl: documentUrl ?? null,
    thirdPartyVerified: Boolean(thirdPartyVerified),
    thirdPartyProvider: thirdPartyProvider ?? null,
    thirdPartyVerifiedAt: thirdPartyVerifiedAt ?? null,
    thirdPartyResponse: thirdPartyResponse ?? null,
  };
  const updateData = {
    ...(documentNumber !== undefined && { documentNumber }),
    ...(documentUrl !== undefined && { documentUrl }),
    ...(thirdPartyVerified !== undefined && { thirdPartyVerified: Boolean(thirdPartyVerified) }),
    ...(thirdPartyProvider !== undefined && { thirdPartyProvider }),
    ...(thirdPartyVerifiedAt !== undefined && { thirdPartyVerifiedAt }),
    ...(thirdPartyResponse !== undefined && { thirdPartyResponse }),
  };
  return prisma.vendorKycDocument.upsert({
    where: { vendorUserId_type: { vendorUserId, type } },
    create: { vendorUserId, type, ...createData },
    update: updateData,
    select: DOC_SELECT,
  });
};

export const updateKycDocumentUrl = ({ vendorUserId, type, documentUrl }) =>
  prisma.vendorKycDocument.update({
    where: { vendorUserId_type: { vendorUserId, type } },
    data: { documentUrl },
    select: DOC_SELECT,
  });

/**
 * Finalize the parked Aadhaar verification — flips thirdPartyVerified from
 * false → true after the user confirms the OTP. Returns null if no AADHAR row
 * exists (caller should call sendAadhaarOtp first).
 */
export const markAadhaarVerified = async ({ vendorUserId }) => {
  const existing = await prisma.vendorKycDocument.findUnique({
    where: { vendorUserId_type: { vendorUserId, type: 'AADHAR' } },
  });
  if (!existing) return null;

  return prisma.vendorKycDocument.update({
    where: { vendorUserId_type: { vendorUserId, type: 'AADHAR' } },
    data: {
      thirdPartyVerified: true,
      thirdPartyVerifiedAt: new Date(),
    },
    select: DOC_SELECT,
  });
};

// ---- Whole-KYC writes (used by /vendor/kyc submit + admin review) ----

/**
 * Vendor submits or resubmits the company-level fields. Documents are NOT
 * touched here — they're managed independently via the verify endpoints.
 *
 * Transactionally saves the form and documents, resets prior review fields,
 * and changes VendorProfile.kycStatus to SUBMITTED.
 */
export const upsertKycAndMarkSubmitted = async ({ vendorUserId, kyc, categoryIds }) => {
  return prisma.$transaction(async (tx) => {
    const created = await tx.vendorKyc.upsert({
      where: { vendorUserId },
      create: {
        vendorUserId,
        ...kyc,
        serviceCategories: { create: categoryIds.map((categoryId) => ({ categoryId })) },
      },
      update: {
        ...kyc,
        submittedAt: new Date(),
        reviewedAt: null,
        reviewedByAdminId: null,
        rejectionReason: null,
        // Replace the whole selection with whatever this submission sent.
        serviceCategories: {
          deleteMany: {},
          create: categoryIds.map((categoryId) => ({ categoryId })),
        },
      },
      select: KYC_SELECT,
    });

    const profile = await tx.vendorProfile.update({
      where: { userId: vendorUserId },
      data: { kycStatus: 'SUBMITTED' },
      select: { userId: true, kycStatus: true, updatedAt: true },
    });

    const savedDocuments = await tx.vendorKycDocument.findMany({
      where: { vendorUserId },
      select: DOC_SELECT,
    });

    return { kyc: { ...mapKycServices(created), documents: savedDocuments }, profile };
  });
};

// KYC review changes marketplace permission only. It must not override a
// separate administrative suspension stored in User.isActive.
export const approveKyc = async ({ vendorUserId, adminId }) => {
  return prisma.$transaction(async (tx) => {
    const kyc = await tx.vendorKyc.update({
      where: { vendorUserId },
      data: {
        reviewedAt: new Date(),
        reviewedByAdminId: adminId,
        rejectionReason: null,
      },
      select: KYC_SELECT,
    });
    const profile = await tx.vendorProfile.update({
      where: { userId: vendorUserId },
      data: { kycStatus: 'APPROVED' },
      select: { userId: true, kycStatus: true, updatedAt: true },
    });
    await tx.vendorKycDocument.updateMany({
      where: { vendorUserId },
      data: {
        isVerified: true,
        verifiedAt: new Date(),
        verifiedByAdminId: adminId,
      },
    });
    const user = await tx.user.findUnique({
      where: { id: vendorUserId },
      select: { id: true, email: true, firstName: true, isActive: true },
    });
    const documents = await tx.vendorKycDocument.findMany({
      where: { vendorUserId },
      select: DOC_SELECT,
    });
    return { kyc: { ...mapKycServices(kyc), documents }, profile, user };
  });
};

// Rejection keeps account activation unchanged. Active vendors can log in,
// see the reason, correct the application, and resubmit it.
export const rejectKyc = async ({ vendorUserId, adminId, reason }) => {
  return prisma.$transaction(async (tx) => {
    const kyc = await tx.vendorKyc.update({
      where: { vendorUserId },
      data: {
        reviewedAt: new Date(),
        reviewedByAdminId: adminId,
        rejectionReason: reason,
      },
      select: KYC_SELECT,
    });
    const profile = await tx.vendorProfile.update({
      where: { userId: vendorUserId },
      data: { kycStatus: 'REJECTED' },
      select: { userId: true, kycStatus: true, updatedAt: true },
    });
    const user = await tx.user.findUnique({
      where: { id: vendorUserId },
      select: { id: true, email: true, firstName: true, isActive: true },
    });
    const documents = await tx.vendorKycDocument.findMany({
      where: { vendorUserId },
      select: DOC_SELECT,
    });
    return { kyc: { ...mapKycServices(kyc), documents }, profile, user };
  });
};

export const listKycSubmissions = async ({ status, take, skip }) => {
  const where = status ? { kycStatus: status } : {};
  const [items, total] = await Promise.all([
    prisma.vendorProfile.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      take,
      skip,
      include: {
        kyc: { select: KYC_SELECT },
        documents: { select: DOC_SELECT },
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            isActive: true,
            emailVerifiedAt: true,
            createdAt: true,
          },
        },
      },
    }),
    prisma.vendorProfile.count({ where }),
  ]);
  return { items: items.map((item) => ({ ...item, kyc: mapKycServices(item.kyc) })), total };
};
