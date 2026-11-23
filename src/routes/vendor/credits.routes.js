import { Router } from 'express';
import * as leadController from '../../controllers/lead.controller.js';
import * as paymentController from '../../controllers/payment.controller.js';
import { validateRequest } from '../../middlewares/validation.middleware.js';
import { creditCheckoutSchema } from '../../validators/payment.validator.js';

const router = Router();
router.get('/', leadController.getWallet);
router.get('/packs', paymentController.listCreditPacks);
router.post('/checkout', validateRequest(creditCheckoutSchema), paymentController.checkoutCredits);

export default router;
