import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import * as kycRepo from '../repositories/vendorKyc.repository.js';

const nextStepFor = (kycStatus) => {
  if (kycStatus === 'APPROVED') return 'DASHBOARD';
  if (kycStatus === 'REJECTED') return 'RESUBMIT_KYC';
  if (kycStatus === 'SUBMITTED') return 'AWAITING_APPROVAL';
  return 'COMPLETE_KYC';
};

const getAccessState = async (req) => {
  if (!req.user || req.user.role !== 'VENDOR') {
    throw ApiError.forbidden('This action is available to vendors only.');
  }
  const state = req.vendorAccess ?? await kycRepo.findVendorAccessState(req.user.id);
  if (!state) throw ApiError.forbidden('Vendor profile not found.');
  if (!state.user.isActive) {
    throw ApiError.forbidden('This account has been deactivated. Please contact support.', {
      code: 'ACCOUNT_DEACTIVATED',
    });
  }
  return state;
};

// Applied once to the vendor router. Besides allowing pending/rejected vendors
// to use their limited dashboard, this makes an admin account suspension take
// effect immediately for every vendor endpoint.
export const requireVendorActive = asyncHandler(async (req, _res, next) => {
  req.vendorAccess = await getAccessState(req);
  return next();
});

// Query the database on every protected action so an admin rejection or
// suspension takes effect immediately, without waiting for JWT expiry.
export const requireKycApproved = asyncHandler(async (req, _res, next) => {
  const state = await getAccessState(req);
  if (state.kycStatus !== 'APPROVED') {
    throw ApiError.forbidden('Admin-approved KYC is required for this action.', {
      code: 'KYC_APPROVAL_REQUIRED',
      kycStatus: state.kycStatus,
      requiredStatus: 'APPROVED',
      nextStep: nextStepFor(state.kycStatus),
    });
  }
  req.vendorAccess = state;
  return next();
});

// A submitted application is read-only during review. Rejected vendors can
// correct their information/documents and resubmit.
export const requireKycEditable = asyncHandler(async (req, _res, next) => {
  const state = await getAccessState(req);
  if (!['PENDING', 'REJECTED'].includes(state.kycStatus)) {
    const underReview = state.kycStatus === 'SUBMITTED';
    throw ApiError.conflict(
      underReview
        ? 'Your KYC is under admin review and cannot be changed.'
        : 'Approved KYC cannot be changed. Please contact support.',
      {
        code: underReview ? 'KYC_UNDER_REVIEW' : 'KYC_ALREADY_APPROVED',
        kycStatus: state.kycStatus,
        nextStep: nextStepFor(state.kycStatus),
      },
    );
  }
  req.vendorAccess = state;
  return next();
});
