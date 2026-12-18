import { z } from 'zod';

const optionalText = (max) => z.string().trim().max(max).optional()
  .or(z.literal('').transform(() => undefined));

export const createContactEnquirySchema = z.object({
  name: z.string().trim().min(2).max(150),
  phone: z.string().trim().regex(/^\+?[0-9][0-9\s-]{6,19}$/, {
    message: 'phone must be a valid phone number',
  }),
  email: z.string().trim().email().max(320).transform((value) => value.toLowerCase()),
  message: z.string().trim().min(1).max(5000),
}).strict();

export const listContactEnquiriesSchema = z.object({
  status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED']).optional(),
  search: z.string().trim().min(1).max(200).optional(),
  take: z.coerce.number().int().min(1).max(100).default(20),
  skip: z.coerce.number().int().min(0).default(0),
}).strict();

export const updateContactEnquirySchema = z.object({
  status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED']),
  adminNote: optionalText(5000),
}).strict();
