import * as kycService from '../services/vendorKyc/index.js';
import { sendSuccess } from '../utils/response.js';
import { asyncHandler } from '../utils/asyncHandler.js';

// --- Vendor-scoped handlers (operates on req.user.id) ---

export const getMyKycStatus = asyncHandler(async (req, res) => {
  const data = await kycService.getMyKycStatus(req.user.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'KYC status retrieved.',
    data,
  });
});

export const submitMyKyc = asyncHandler(async (req, res) => {
  const data = await kycService.submitMyKyc({
    vendorUserId: req.user.id,
    payload: req.body,
  });
  return sendSuccess(res, {
    statusCode: 201,
    message: 'KYC submitted. Awaiting admin review.',
    data,
  });
});

const saveDocument = (type, label) => asyncHandler(async (req, res) => {
  const data = await kycService.saveDocumentForManualReview({
    vendorUserId: req.user.id,
    type,
    number: req.body.number,
    documentUrl: req.body.documentUrl,
  });
  return sendSuccess(res, {
    message: `${label} saved. Admin will verify it during KYC review.`,
    data,
  });
});

export const savePan = saveDocument('PAN', 'PAN');
export const saveAadhaar = saveDocument('AADHAR', 'Aadhaar');
export const saveGstin = saveDocument('GSTIN', 'GSTIN');
export const saveCin = saveDocument('CIN', 'CIN');

// --- Admin-scoped handlers ---

export const listKycForAdmin = asyncHandler(async (req, res) => {
  const data = await kycService.listKycForAdmin(req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'KYC submissions retrieved.',
    data,
  });
});

export const approveVendorKyc = asyncHandler(async (req, res) => {
  const data = await kycService.approveVendorKyc({
    vendorUserId: req.params.userId,
    adminId: req.user.id,
  });
  return sendSuccess(res, {
    statusCode: 200,
    message: 'KYC approved successfully.',
    data,
  });
});

export const rejectVendorKyc = asyncHandler(async (req, res) => {
  const data = await kycService.rejectVendorKyc({
    vendorUserId: req.params.userId,
    adminId: req.user.id,
    reason: req.body.reason,
  });
  return sendSuccess(res, {
    statusCode: 200,
    message: 'KYC rejected.',
    data,
  });
});
