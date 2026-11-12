import { Router } from 'express';
import * as controller from '../../controllers/importedVendor.controller.js';
import { uploadVendorCsv } from '../../middlewares/importedVendorUpload.middleware.js';
import { validateRequest } from '../../middlewares/validation.middleware.js';
import {
  importVendorCsvSchema,
  listImportedVendorsAdminSchema,
  updateImportedVendorVisibilitySchema,
} from '../../validators/importedVendor.validator.js';

const router = Router();
router.post(
  '/import',
  uploadVendorCsv,
  validateRequest(importVendorCsvSchema),
  controller.importCsv,
);
router.get(
  '/',
  validateRequest(listImportedVendorsAdminSchema, 'query'),
  controller.listAdmin,
);
router.get('/:vendorId', controller.getAdmin);
router.patch(
  '/:vendorId/visibility',
  validateRequest(updateImportedVendorVisibilitySchema),
  controller.updateVisibility,
);
export default router;
