import { Router } from 'express';
import * as controller from '../../controllers/publicVendor.controller.js';
import { validateRequest } from '../../middlewares/validation.middleware.js';
import {
  listPublicVendorsQuerySchema,
  publicVendorDetailQuerySchema,
} from '../../validators/publicVendor.validator.js';
import { listImportedVendorsPublicSchema } from '../../validators/importedVendor.validator.js';
import * as importedVendorController from '../../controllers/importedVendor.controller.js';

const router = Router();

router.get(
  '/directory',
  validateRequest(listImportedVendorsPublicSchema, 'query'),
  importedVendorController.listPublic,
);
router.get('/directory/:vendorId', importedVendorController.getPublic);
router.get('/', validateRequest(listPublicVendorsQuerySchema, 'query'), controller.listPublicVendors);
router.get('/:vendorId', validateRequest(publicVendorDetailQuerySchema, 'query'), controller.getPublicVendor);

export default router;
