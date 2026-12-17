import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import * as service from '../services/contactEnquiry/index.js';

export const submit = asyncHandler(async (req, res) => sendSuccess(res, {
  statusCode: 201,
  message: 'Your enquiry has been submitted successfully.',
  data: await service.submit(req.body),
}));

export const list = asyncHandler(async (req, res) => sendSuccess(res, {
  message: 'Contact enquiries retrieved.',
  data: await service.list(req.query),
}));

export const get = asyncHandler(async (req, res) => sendSuccess(res, {
  message: 'Contact enquiry retrieved.',
  data: await service.get(req.params.enquiryId),
}));

export const update = asyncHandler(async (req, res) => sendSuccess(res, {
  message: 'Contact enquiry updated.',
  data: await service.update({ id: req.params.enquiryId, adminId: req.user.id, ...req.body }),
}));
