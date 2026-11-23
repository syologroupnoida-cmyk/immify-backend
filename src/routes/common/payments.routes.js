import { Router } from 'express';
import { authenticateUser } from '../../middlewares/auth.middleware.js';
import { validateRequest } from '../../middlewares/validation.middleware.js';
import { verifyPaymentSchema } from '../../validators/payment.validator.js';
import * as controller from '../../controllers/payment.controller.js';

const router = Router();
router.post('/webhooks/:provider', controller.webhook);
router.use(authenticateUser);
router.get('/orders', controller.listMyOrders);
router.get('/orders/:orderId', controller.getMyOrder);
router.post('/orders/:orderId/retry', controller.retryOrder);
router.post('/orders/:orderId/verify', validateRequest(verifyPaymentSchema), controller.verifyCheckout);
export default router;
