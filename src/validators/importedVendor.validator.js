import { z } from 'zod';

const queryBoolean = z.enum(['true', 'false']).transform((value) => value === 'true');
const pagination = {
  take: z.coerce.number().int().min(1).max(100).default(20),
  skip: z.coerce.number().int().min(0).default(0),
};
const filters = {
  search: z.string().trim().min(1).max(100).optional(),
  category: z.string().trim().min(1).max(150).optional(),
  city: z.string().trim().min(1).max(100).optional(),
  state: z.string().trim().min(1).max(100).optional(),
};

export const importVendorCsvSchema = z.object({
  publish: z.union([queryBoolean, z.boolean()]).optional().default(false),
}).strict();

export const listImportedVendorsAdminSchema = z.object({
  ...pagination,
  ...filters,
  isPublished: queryBoolean.optional(),
  hasIssues: queryBoolean.optional(),
}).strict();

export const listImportedVendorsPublicSchema = z.object({ ...pagination, ...filters }).strict();

export const updateImportedVendorVisibilitySchema = z.object({ isPublished: z.boolean() }).strict();
