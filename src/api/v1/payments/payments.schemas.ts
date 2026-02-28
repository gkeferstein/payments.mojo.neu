/**
 * Payment Validation Schemas
 * Zod schemas for payment endpoint validation
 */

import { z } from 'zod';
import { PaymentProvider, PaymentMethod } from '../../../domains/payment/models';

/**
 * Create payment request schema
 */
export const createPaymentSchema = z.object({
  order_id: z.string().min(1, 'Order ID is required').max(200),
  provider: z.nativeEnum(PaymentProvider, {
    errorMap: () => ({ message: 'Provider must be a valid Payment Provider' }),
  }),
  method: z.nativeEnum(PaymentMethod).optional(),
  payment_method: z.nativeEnum(PaymentMethod).optional(), // Alias for method
  amount: z.number().positive('Amount must be greater than 0'),
  currency: z.string().length(3, 'Currency must be 3 characters (ISO 4217)').toUpperCase(),
  provider_reference: z.string().max(255).optional(),
  status: z.string().optional(), // Will be validated against PaymentStatus enum in controller
  success_url: z.string().url('Success URL must be a valid URI').max(2000).optional(),
  cancel_url: z.string().url('Cancel URL must be a valid URI').max(2000).optional(),
  metadata: z.record(z.unknown()).optional().refine(
    (metadata) => {
      if (!metadata) return true;
      const metadataSize = JSON.stringify(metadata).length;
      return metadataSize <= 64 * 1024; // 64KB max
    },
    { message: 'metadata is too large (max 64KB)' }
  ),
});

/**
 * List payments query schema
 */
export const listPaymentsQuerySchema = z.object({
  limit: z.coerce.number().int().positive().min(1).max(1000).optional().default(50),
  offset: z.coerce.number().int().nonnegative().optional(),
  page: z.coerce.number().int().positive().optional(),
  status: z.string().optional(), // Will be validated against PaymentStatus enum in controller
  order_id: z.string().uuid('Invalid order ID format').optional(),
  provider: z.string().optional(),
  from_date: z.string().datetime('Invalid date format').optional(),
  to_date: z.string().datetime('Invalid date format').optional(),
}).refine(
  (data) => {
    if (data.from_date && data.to_date) {
      const fromDate = new Date(data.from_date);
      const toDate = new Date(data.to_date);
      return fromDate <= toDate;
    }
    return true;
  },
  { message: 'from_date must be before or equal to to_date', path: ['to_date'] }
);

/**
 * Payment ID parameter schema
 */
export const paymentIdParamSchema = z.object({
  id: z.string().uuid('Invalid payment ID format'),
});

/**
 * Order ID parameter schema (for payments by order)
 */
export const orderIdParamSchema = z.object({
  orderId: z.string().uuid('Invalid order ID format'),
});

/**
 * Refund payment request schema
 * Supports partial refunds (amount < payment amount) and full refunds (no amount)
 */
export const refundPaymentSchema = z.object({
  amount: z.number().positive('Refund amount must be greater than 0').optional(),
  reason: z.string().max(500, 'Reason must be at most 500 characters').optional(),
});

// Type exports for use in controllers
export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;
export type ListPaymentsQuery = z.infer<typeof listPaymentsQuerySchema>;
export type RefundPaymentInput = z.infer<typeof refundPaymentSchema>;




