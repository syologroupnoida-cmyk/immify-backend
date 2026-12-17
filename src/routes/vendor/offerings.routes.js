import { Router } from 'express';
import { validateRequest } from '../../middlewares/validation.middleware.js';
import { updateOfferingsSchema } from '../../validators/lead.validator.js';
import * as leadController from '../../controllers/lead.controller.js';
import { requireKycApproved } from '../../middlewares/kyc.middleware.js';

const router = Router();
router.use(requireKycApproved);

router.get('/', leadController.getOfferings);
router.put('/', validateRequest(updateOfferingsSchema), leadController.replaceOfferings);

export default router;
