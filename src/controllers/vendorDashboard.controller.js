import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import * as service from '../services/vendorDashboard/index.js';

export const getDashboardContext = asyncHandler(async (req, res) => {
  const data = await service.getDashboardContext({
    vendorUserId: req.user.id,
    accessState: req.vendorAccess,
  });
  return sendSuccess(res, {
    message: 'Vendor dashboard context retrieved.',
    data,
  });
});
