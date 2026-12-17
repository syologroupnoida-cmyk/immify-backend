import { Router } from 'express';
import { validateRequest } from '../../middlewares/validation.middleware.js';
import { listContactEnquiriesSchema, updateContactEnquirySchema } from '../../validators/contactEnquiry.validator.js';
import * as controller from '../../controllers/contactEnquiry.controller.js';

const router = Router();

router.get('/', validateRequest(listContactEnquiriesSchema, 'query'), controller.list);
router.get('/:enquiryId', controller.get);
router.patch('/:enquiryId', validateRequest(updateContactEnquirySchema), controller.update);

export default router;
