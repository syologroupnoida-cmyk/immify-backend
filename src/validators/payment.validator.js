import { z } from 'zod';

const id = z.string().trim().min(1).max(200);

export const checkoutOptionsSchema = z.object({
  idempotencyKey: id.optional(),
}).strict();

export const creditCheckoutSchema = z.object({
  creditPackId: id,
  idempotencyKey: id.optional(),
}).strict();

export const verifyPaymentSchema = z.object({
  providerPaymentId: id,
  signature: z.string().trim().min(1).max(1000),
}).strict();

export const createCreditPackSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(1000).nullable().optional(),
  credits: z.number().int().positive().max(10000000),
  priceInPaise: z.number().int().positive().max(2147483647),
  currency: z.string().trim().length(3).transform((v) => v.toUpperCase()).default('INR'),
  isActive: z.boolean().default(true),
  displayOrder: z.number().int().min(0).default(0),
}).strict();

export const updateCreditPackSchema = createCreditPackSchema.partial().strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'At least one field is required' });
