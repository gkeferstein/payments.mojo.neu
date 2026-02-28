/**
 * Tenant Validation Schemas
 * Zod schemas for tenant endpoint validation
 */

import { z } from 'zod';

/**
 * Create tenant request schema
 */
export const createTenantSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255),
  platform_fee_percent: z.number().min(0).max(100).optional(),
  clerk_org_id: z.string().startsWith('org_').optional().nullable(),
  is_personal: z.boolean().optional().default(false),
  metadata: z.record(z.any()).optional(),
});

/**
 * Update tenant request schema
 */
export const updateTenantSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  platform_fee_percent: z.number().min(0).max(100).optional(),
  status: z.enum(['active', 'inactive', 'suspended']).optional(),
  metadata: z.record(z.any()).optional(),
});

/**
 * Tenant ID parameter schema (supports UUID and Clerk org ID)
 */
export const tenantIdParamSchema = z.object({
  id: z.string().min(1, 'Tenant ID is required'),
});

/**
 * List tenants query schema
 */
export const listTenantsQuerySchema = z.object({
  limit: z.coerce.number().int().positive().max(100).optional().default(100),
  offset: z.coerce.number().int().min(0).optional().default(0),
});

/**
 * Create onboarding link request schema
 */
export const createOnboardingLinkSchema = z.object({
  return_url: z.string().url().optional(),
  refresh_url: z.string().url().optional(),
});

/**
 * Update channel config schema
 */
export const updateChannelConfigSchema = z.object({
  enabled: z.boolean().optional(),
  api_key: z.string().optional(),
  api_secret: z.string().optional(),
  webhook_secret: z.string().optional(),
  base_url: z.string().url().optional(),
  callback_url: z.string().url().optional(),
  webhook_url: z.string().url().optional(),
  config: z.record(z.any()).optional(),
  shadow_mode: z.boolean().optional(),
});

// Type exports for use in controllers
export type CreateTenantInput = z.infer<typeof createTenantSchema>;
export type UpdateTenantInput = z.infer<typeof updateTenantSchema>;
export type ListTenantsQuery = z.infer<typeof listTenantsQuerySchema>;
export type CreateOnboardingLinkInput = z.infer<typeof createOnboardingLinkSchema>;
export type UpdateChannelConfigInput = z.infer<typeof updateChannelConfigSchema>;

