/**
 * Order Validation Schemas
 * Zod schemas for order endpoint validation
 */

import { z } from 'zod';

/**
 * Order item schema
 */
const orderItemSchema = z.object({
  name: z.string().min(1, 'Item name is required'),
  sku: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  quantity: z.number().int().positive('Quantity must be a positive integer'),
  unit_price: z.number().nonnegative('Unit price cannot be negative'),
  tax_rate: z.number().min(0).max(100).optional().default(0), // 0-100 percent
  metadata: z.record(z.any()).optional(),
});

/**
 * Create order request schema
 */
export const createOrderSchema = z.object({
  source: z.string().min(1, 'source is required').max(50),
  source_order_id: z.string().min(1, 'source_order_id is required').max(255),
  customer_id: z.string().uuid('Invalid customer ID format').optional().nullable(),
  status: z.enum(['pending', 'processing', 'completed', 'paid', 'cancelled', 'refunded']).optional(),
  items: z.array(orderItemSchema).optional().default([]),
  currency: z.string().length(3, 'Currency must be 3 characters (ISO 4217)').toUpperCase().default('EUR'),
  // Optional totals - if not provided, will be calculated from items
  subtotal: z.number().nonnegative().optional(),
  tax_total: z.number().nonnegative().optional(),
  shipping_total: z.number().nonnegative().optional().default(0),
  discount_total: z.number().nonnegative().optional().default(0),
  grand_total: z.number().nonnegative().optional(),
  // Flags
  skip_invoice: z.boolean().optional().default(false),
  is_readonly: z.boolean().optional().default(false),
  // Affiliate
  affiliate_account_id: z.string().optional().nullable(),
  // Metadata
  metadata: z.record(z.any()).optional(),
});

/**
 * Update order status request schema
 */
export const updateOrderStatusSchema = z.object({
  status: z.enum(
    ['pending', 'processing', 'completed', 'paid', 'cancelled', 'refunded'],
    { errorMap: () => ({ message: 'Status must be one of: pending, processing, completed, paid, cancelled, refunded' }) }
  ),
  reason: z.string().max(500).optional(),
});

/**
 * Order ID parameter schema
 */
export const orderIdParamSchema = z.object({
  id: z.string().uuid('Invalid order ID format'),
});

/**
 * Order by source parameters schema
 */
export const orderSourceParamsSchema = z.object({
  source: z.string().min(1, 'Source is required'),
  sourceOrderId: z.string().min(1, 'Source order ID is required'),
});

/**
 * List orders query schema (for pagination/filtering)
 */
export const listOrdersQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(100).optional().default(100),
  status: z.enum(['pending', 'processing', 'completed', 'paid', 'cancelled', 'refunded']).optional(),
  source: z.string().optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

// Type exports for use in controllers
export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>;
export type ListOrdersQuery = z.infer<typeof listOrdersQuerySchema>;
