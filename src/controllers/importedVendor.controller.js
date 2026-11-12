import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import * as service from '../services/importedVendor/index.js';

const ok = (res, message, data, statusCode = 200) => sendSuccess(res, { statusCode, message, data });

export const importCsv = asyncHandler(async (req, res) => ok(res, 'Vendor CSV imported.', await service.importCsv({
  buffer: req.file?.buffer,
  adminId: req.user.id,
  publish: req.body.publish,
}), 201));
export const listAdmin = asyncHandler(async (req, res) => ok(res, 'Imported vendors retrieved.', await service.listAdmin(req.query)));
export const getAdmin = asyncHandler(async (req, res) => ok(res, 'Imported vendor retrieved.', await service.getAdmin(req.params.vendorId)));
export const updateVisibility = asyncHandler(async (req, res) => ok(res, 'Imported vendor visibility updated.', await service.setPublished(req.params.vendorId, req.body.isPublished)));
export const listPublic = asyncHandler(async (req, res) => ok(res, 'Directory vendors retrieved.', await service.listPublic(req.query)));
export const getPublic = asyncHandler(async (req, res) => ok(res, 'Directory vendor retrieved.', await service.getPublic(req.params.vendorId)));
