import { Router } from 'express';
import { validateRequest } from '../../middlewares/validation.middleware.js';
import { createCreditPackSchema, updateCreditPackSchema } from '../../validators/payment.validator.js';
import * as controller from '../../controllers/payment.controller.js';

const router = Router();
router.get('/', controller.listAdminCreditPacks);
router.post('/', validateRequest(createCreditPackSchema), controller.createCreditPack);
router.get('/:creditPackId', controller.getAdminCreditPack);
router.patch('/:creditPackId', validateRequest(updateCreditPackSchema), controller.updateCreditPack);
router.delete('/:creditPackId', controller.deactivateCreditPack);
export default router;
