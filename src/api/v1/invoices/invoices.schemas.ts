/**
 * Invoice Validation Schemas
 * Zod schemas for invoice endpoint validation
 */

import { z } from 'zod';
import { InvoiceStatus, InvoiceType } from '../../../domains/invoice/models';

/**
 * List invoices query schema
 */
export const listInvoicesQuerySchema = z.object({
  status: z.nativeEnum(InvoiceStatus).optional(),
  type: z.nativeEnum(InvoiceType).optional(),
  order_id: z.string().uuid('Invalid order ID format').optional(),
  from_date: z.string().datetime('Invalid date format').optional(),
  to_date: z.string().datetime('Invalid date format').optional(),
  limit: z.coerce.number().int().positive().min(1).max(1000).optional().default(50),
  offset: z.coerce.number().int().nonnegative().optional().default(0),
});

/**
 * Invoice ID parameter schema
 */
export const invoiceIdParamSchema = z.object({
  id: z.string().uuid('Invalid invoice ID format'),
});

/**
 * Order ID parameter schema (for invoices by order)
 */
export const invoiceOrderIdParamSchema = z.object({
  orderId: z.string().uuid('Invalid order ID format'),
});

/**
 * Finalize invoice body schema
 */
export const finalizeInvoiceBodySchema = z.object({
  invoice_number: z.string().optional(),
});

/**
 * Mark invoice as paid body schema
 */
export const markInvoicePaidBodySchema = z.object({
  paid_at: z.string().datetime('Invalid date format').optional(),
  payment_reference: z.string().max(255).optional(),
});

/**
 * Cancel invoice body schema
 */
export const cancelInvoiceBodySchema = z.object({
  reason: z.string().max(500).optional(),
});

/**
 * Create credit note body schema
 */
export const createCreditNoteBodySchema = z.object({
  reason: z.string().max(500).optional(),
  items: z.array(z.object({
    invoice_item_id: z.string().uuid('Invalid invoice item ID format').optional(),
    description: z.string().min(1),
    quantity: z.number().positive(),
    unit_price: z.number().nonnegative(),
    tax_rate: z.number().min(0).max(100).optional().default(0),
  })).optional(),
});

/**
 * Export invoices query schema
 */
export const exportInvoicesQuerySchema = z.object({
  from_date: z.string().datetime('Invalid date format').optional(),
  to_date: z.string().datetime('Invalid date format').optional(),
  status: z.nativeEnum(InvoiceStatus).optional(),
  format: z.enum(['csv', 'json']).optional().default('csv'),
});

/**
 * Export DATEV query schema
 */
export const exportDatevQuerySchema = z.object({
  from_date: z.string().datetime('Invalid date format'),
  to_date: z.string().datetime('Invalid date format'),
  tenant_id: z.string().optional(),
});

/**
 * Export all PDFs query schema
 */
export const exportAllPdfQuerySchema = z.object({
  invoice_ids: z.string().uuid('Invalid invoice ID format').array().optional(),
  status: z.nativeEnum(InvoiceStatus).optional(),
  from_date: z.string().datetime('Invalid date format').optional(),
  to_date: z.string().datetime('Invalid date format').optional(),
});

// Type exports for use in controllers
export type ListInvoicesQuery = z.infer<typeof listInvoicesQuerySchema>;
export type FinalizeInvoiceBody = z.infer<typeof finalizeInvoiceBodySchema>;
export type MarkInvoicePaidBody = z.infer<typeof markInvoicePaidBodySchema>;
export type CancelInvoiceBody = z.infer<typeof cancelInvoiceBodySchema>;
export type CreateCreditNoteBody = z.infer<typeof createCreditNoteBodySchema>;
export type ExportInvoicesQuery = z.infer<typeof exportInvoicesQuerySchema>;
export type ExportDatevQuery = z.infer<typeof exportDatevQuerySchema>;
export type ExportAllPdfQuery = z.infer<typeof exportAllPdfQuerySchema>;
