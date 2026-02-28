/**
 * Orders with Payment Intent Validation Schemas
 * Zod schemas for combined order + payment intent creation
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
 * Create order with payment intent request schema
 */
export const createOrderWithPaymentIntentSchema = z.object({
  // Order data
  source: z.string().min(1, 'source is required').max(50),
  source_order_id: z.string().min(1, 'source_order_id is required').max(255),
  customer_id: z.string().uuid('Invalid customer ID format').optional().nullable(),
  items: z.array(orderItemSchema).min(1, 'At least one item is required'),
  currency: z.string().length(3, 'Currency must be 3 characters (ISO 4217)').toUpperCase().default('EUR'),
  // Optional totals - if not provided, will be calculated from items
  subtotal: z.number().nonnegative().optional(),
  tax_total: z.number().nonnegative().optional(),
  shipping_total: z.number().nonnegative().optional().default(0),
  discount_total: z.number().nonnegative().optional().default(0),
  grand_total: z.number().nonnegative().optional(),
  // Metadata
  metadata: z.record(z.any()).optional(),
  // Affiliate
  affiliate_account_id: z.string().optional().nullable(),

  // Payment data
  payment_method: z.enum(['terminal', 'online'], {
    errorMap: () => ({ message: 'payment_method must be "terminal" or "online"' }),
  }),
  // Terminal-specific fields
  location_id: z.string().optional(),
  reader_id: z.string().optional(),
  // Online-specific fields
  customer_stripe_id: z.string().optional(),
});

// Type exports for use in controllers
export type CreateOrderWithPaymentIntentInput = z.infer<typeof createOrderWithPaymentIntentSchema>;

