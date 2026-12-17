import { z } from 'zod';

const optionalText = (max) => z.string().trim().max(max).optional()
  .or(z.literal('').transform(() => undefined));

const weddingDate = z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, {
  message: 'weddingDate must use YYYY-MM-DD format',
}).refine((value) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, { message: 'weddingDate must be a valid calendar date' })
  .transform((value) => new Date(`${value}T00:00:00.000Z`));

export const createContactEnquirySchema = z.object({
  fullName: z.string().trim().min(2).max(150),
  email: z.string().trim().email().max(320).transform((value) => value.toLowerCase()),
  mobileNumber: z.string().trim().regex(/^\+?[0-9][0-9\s-]{6,19}$/, {
    message: 'mobileNumber must be a valid phone number',
  }),
  weddingCity: z.string().trim().min(2).max(150),
  weddingDate,
  servicesRequired: z.string().trim().min(2).max(500),
  message: optionalText(5000),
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
