/**
 * Invoice Repository
 * Data access layer for invoice operations
 */

import { db } from '../../../infrastructure/database';
import {
  Invoice,
  CreateInvoiceInput,
  UpdateInvoiceInput,
  InvoiceFilters,
  InvoiceStatus,
} from '../models';
import { createId } from '../../../utils/id';

export class InvoiceRepository {
  private readonly tableName = 'invoices';

  /**
   * Create a new invoice
   */
  async create(input: CreateInvoiceInput): Promise<Invoice> {
    const id = createId();
    const now = new Date();

    const [invoice] = await db(this.tableName)
      .insert({
        id,
        tenant_id: input.tenant_id || null,
        order_id: input.order_id,
        type: input.type || 'standard',
        status: InvoiceStatus.DRAFT,
        original_invoice_id: input.original_invoice_id,
        customer_snapshot: JSON.stringify(input.customer_snapshot),
        invoice_items: JSON.stringify(input.invoice_items),
        subtotal: input.subtotal,
        tax_total: input.tax_total,
        shipping_total: input.shipping_total,
        discount_total: input.discount_total,
        grand_total: input.grand_total,
        currency: input.currency || 'EUR',
        metadata: JSON.stringify(input.metadata || {}),
        created_at: now,
        updated_at: now,
      })
      .returning('*');

    return this.parseInvoice(invoice);
  }

  /**
   * Find invoice by ID
   */
  async findById(id: string, tenantId?: string): Promise<Invoice | null> {
    let query = db(this.tableName).where({ id });

    if (tenantId) {
      query = query.where({ tenant_id: tenantId });
    }

    const invoice = await query.first();
    if (!invoice) {
      return null;
    }
    return this.parseInvoice(invoice);
  }

  /**
   * Find invoices by order ID
   */
  async findByOrderId(orderId: string, tenantId?: string): Promise<Invoice[]> {
    let query = db(this.tableName)
      .where('order_id', orderId)
      .orderBy('created_at', 'desc');
    
    if (tenantId) {
      query = query.where('tenant_id', tenantId);
    }
    
    const invoices = await query;
    return invoices.map((inv: any) => this.parseInvoice(inv));
  }

  /**
   * Find all invoices with filters
   */
  async findAll(filters: InvoiceFilters = {}): Promise<Invoice[]> {
    let query = db(this.tableName).orderBy('created_at', 'desc');

    if (filters.tenant_id) {
      query = query.where('tenant_id', filters.tenant_id);
    }
    if (filters.status) {
      query = query.where('status', filters.status);
    }
    if (filters.type) {
      query = query.where('type', filters.type);
    }
    if (filters.order_id) {
      query = query.where('order_id', filters.order_id);
    }
    if (filters.from_date) {
      query = query.where('created_at', '>=', filters.from_date);
    }
    if (filters.to_date) {
      query = query.where('created_at', '<=', filters.to_date);
    }
    if (filters.limit) {
      query = query.limit(filters.limit);
    }
    if (filters.offset) {
      query = query.offset(filters.offset);
    }

    const invoices = await query;
    return invoices.map((inv: any) => this.parseInvoice(inv));
  }

  /**
   * Update invoice
   */
  async findByStatus(
    status: InvoiceStatus,
    limit: number = 100,
    tenantId?: string
  ): Promise<Invoice[]> {
    let query = db(this.tableName).where({ status });

    if (tenantId) {
      query = query.where({ tenant_id: tenantId });
    }

    const invoices = await query.orderBy('created_at', 'desc').limit(limit);
    return invoices.map((inv) => this.parseInvoice(inv));
  }

  /**
   * Find invoices by date range
   */
  async findByDateRange(fromDate: Date, toDate: Date, limit: number = 1000): Promise<Invoice[]> {
    const invoices = await db(this.tableName)
      .whereBetween('created_at', [fromDate, toDate])
      .orderBy('created_at', 'desc')
      .limit(limit);
    return invoices.map((inv) => this.parseInvoice(inv));
  }

  /**
   * Find issued invoices by date range (for export)
   */
  async findIssuedInvoicesByDateRange(fromDate: Date, toDate: Date): Promise<Invoice[]> {
    const invoices = await db(this.tableName)
      .where({ status: InvoiceStatus.ISSUED })
      .whereBetween('issued_at', [fromDate, toDate])
      .orderBy('issued_at', 'desc');
    return invoices.map((inv) => this.parseInvoice(inv));
  }

  /**
   * Update invoice (only allowed for draft invoices)
   */
  async update(invoiceId: string, input: UpdateInvoiceInput, tenantId?: string): Promise<Invoice | null> {
    const updateData: any = {
      updated_at: new Date(),
    };

    if (input.status !== undefined) updateData.status = input.status;
    if (input.invoice_number !== undefined) updateData.invoice_number = input.invoice_number;
    if (input.issued_at !== undefined) updateData.issued_at = input.issued_at;
    if (input.paid_at !== undefined) updateData.paid_at = input.paid_at;
    if (input.pdf_path !== undefined) updateData.pdf_path = input.pdf_path;
    if (input.metadata !== undefined) updateData.metadata = JSON.stringify(input.metadata);

    let query = db(this.tableName).where('id', invoiceId);
    
    if (tenantId) {
      query = query.where('tenant_id', tenantId);
    }

    const [invoice] = await query.update(updateData).returning('*');

    if (!invoice) {
      return null;
    }
    // Use parseInvoice if it exists, otherwise use mapToInvoice
    if (typeof (this as any).parseInvoice === 'function') {
      return (this as any).parseInvoice(invoice);
    }
    return (this as any).mapToInvoice(invoice);
  }

  /**
   * Generate next invoice number
   * Uses invoice_number_sequence table
   */
  async generateInvoiceNumber(): Promise<string> {
    const year = new Date().getFullYear();

    // Get or create sequence for current year
    const result = await db.raw(
      `
      INSERT INTO invoice_number_sequence (year, last_number)
      VALUES (?, 0)
      ON CONFLICT (year) DO UPDATE SET last_number = invoice_number_sequence.last_number + 1
      RETURNING last_number
    `,
      [year]
    );

    const lastNumber = result.rows[0].last_number + 1;

    // Update to the actual number used
    await db('invoice_number_sequence').where('year', year).update({ last_number: lastNumber });

    // Format: INV-YYYY-XXXXX (e.g., INV-2024-00001)
    return `INV-${year}-${String(lastNumber).padStart(5, '0')}`;
  }

  /**
   * Count invoices with filters
   */
  async count(filters: InvoiceFilters = {}): Promise<number> {
    let query = db(this.tableName).count('* as count');

    if (filters.status) {
      query = query.where('status', filters.status);
    }
    if (filters.type) {
      query = query.where('type', filters.type);
    }

    const result = await query.first();
    return parseInt(result?.count as string, 10) || 0;
  }

  /**
   * Parse invoice from database row
   */
  private parseInvoice(row: any): Invoice {
    return {
      ...row,
      customer_snapshot:
        typeof row.customer_snapshot === 'string'
          ? JSON.parse(row.customer_snapshot)
          : row.customer_snapshot,
      invoice_items:
        typeof row.invoice_items === 'string' ? JSON.parse(row.invoice_items) : row.invoice_items,
      metadata: typeof row.metadata === 'string' ? JSON.parse(row.metadata) : row.metadata,
      subtotal: parseFloat(row.subtotal),
      tax_total: parseFloat(row.tax_total),
      shipping_total: parseFloat(row.shipping_total),
      discount_total: parseFloat(row.discount_total),
      grand_total: parseFloat(row.grand_total),
    };
  }
}

export const invoiceRepository = new InvoiceRepository();
