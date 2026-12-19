import { Router } from 'express';
import { sendSuccess } from '../../utils/response.js';
import { validateRequest } from '../../middlewares/validation.middleware.js';
import * as kycController from '../../controllers/vendorKyc.controller.js';
import * as dashboardController from '../../controllers/vendorDashboard.controller.js';
import { requireKycEditable } from '../../middlewares/kyc.middleware.js';
import {
  submitKycSchema,
  savePanDocumentSchema,
  saveAadhaarDocumentSchema,
  saveGstinDocumentSchema,
  saveCinDocumentSchema,
} from '../../validators/vendorKyc.validator.js';

const router = Router();

router.get('/dashboard-context', dashboardController.getDashboardContext);

router.get('/ping', (req, res) =>
  sendSuccess(res, {
    message: 'Vendor panel reachable.',
    data: { user: req.user },
  }),
);

// PAN and Aadhaar documents are submitted here and reviewed manually by an admin.
router.get('/kyc', kycController.getMyKycStatus);
router.post('/kyc', requireKycEditable, validateRequest(submitKycSchema), kycController.submitMyKyc);

router.post('/kyc/verify/pan', requireKycEditable, validateRequest(savePanDocumentSchema), kycController.savePan);
router.post('/kyc/verify/aadhaar', requireKycEditable, validateRequest(saveAadhaarDocumentSchema), kycController.saveAadhaar);
router.post('/kyc/verify/gstin', requireKycEditable, validateRequest(saveGstinDocumentSchema), kycController.saveGstin);
router.post('/kyc/verify/cin', requireKycEditable, validateRequest(saveCinDocumentSchema), kycController.saveCin);

export default router;
