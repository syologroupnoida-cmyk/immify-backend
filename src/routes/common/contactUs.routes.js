import { Router } from 'express';
import { validateRequest } from '../../middlewares/validation.middleware.js';
import { createRateLimit } from '../../middlewares/rateLimit.middleware.js';
import { createContactEnquirySchema } from '../../validators/contactEnquiry.validator.js';
import * as controller from '../../controllers/contactEnquiry.controller.js';

const router = Router();
const contactRateLimit = createRateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: 'Too many contact enquiries. Please try again later.',
  code: 'CONTACT_ENQUIRY_RATE_LIMITED',
});

router.post('/', contactRateLimit, validateRequest(createContactEnquirySchema), controller.submit);

export default router;
