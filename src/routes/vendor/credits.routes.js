import { Router } from 'express';
import * as leadController from '../../controllers/lead.controller.js';
import * as paymentController from '../../controllers/payment.controller.js';
import { validateRequest } from '../../middlewares/validation.middleware.js';
import { creditCheckoutSchema } from '../../validators/payment.validator.js';
import { requireKycApproved } from '../../middlewares/kyc.middleware.js';

const router = Router();
router.get('/', leadController.getWallet);
router.get('/packs', paymentController.listCreditPacks);
router.post('/checkout', requireKycApproved, validateRequest(creditCheckoutSchema), paymentController.checkoutCredits);

export default router;
