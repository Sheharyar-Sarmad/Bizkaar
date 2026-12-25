import { z } from "zod";

export const tenantOwnerSchema = z.object({
  email: z.string().trim().email().max(255),
  first_name: z.string().trim().min(1).max(100),
  last_name: z.string().trim().min(1).max(100),
}).strict();

export const createTenantSchema = z.object({
  name: z.string().trim().min(2).max(150),

  legal_name: z.string()
    .trim()
    .max(200)
    .nullable()
    .optional(),

  slug: z.string()
    .trim()
    .min(2)
    .max(160)
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/i,
      "Tenant slug must contain letters, numbers and hyphens only.",
    ),

  business_category_id: z.string().uuid(),

  timezone: z.string().trim().min(1).max(100).optional(),

  locale: z.string().trim().min(1).max(20).optional(),

  owner: tenantOwnerSchema,
}).strict();

export type CreateTenantSchemaInput =
  z.infer<typeof createTenantSchema>;
