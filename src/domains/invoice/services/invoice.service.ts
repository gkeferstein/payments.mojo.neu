/**
 * Invoice Service
 * Business logic for invoice operations
 * 
 * KISS: Tenant-Isolation passiert im Repository (WHERE tenant_id = ?).
 * Keine redundanten Checks im Service nötig.
 */

import { invoiceRepository } from '../repositories/invoice.repository';
import { invoiceStatusHistoryRepository } from '../repositories/invoice-status-history.repository';
import { pdfService } from './pdf.service';
import {
  Invoice,
  CreateInvoiceInput,
  InvoiceFilters,
  InvoiceItem,
  InvoiceStatus,
  InvoiceType,
  isValidInvoiceStatusTransition,
} from '../models';
import { db } from '../../../infrastructure/database';
import { logger } from '../../../infrastructure/logging/logger';
import { auditLogService } from '../../../infrastructure/audit';
import { sendInvoiceEmail } from '../../../infrastructure/notifications/email.service';
import { NotFoundError, BusinessLogicError, ErrorCode, getUserMessage } from '../../../infrastructure/errors';
import { parseMetadata } from '../../../utils/database-helpers';
import { withTransaction } from '../../../infrastructure/database/transaction';

export class InvoiceService {
  /**
   * Create invoice from an order
   */
  async createInvoiceFromOrder(orderId: string, changedBy: string = 'system'): Promise<Invoice> {
    const [order, orderItems] = await Promise.all([
      db('orders').where('id', orderId).first(),
      db('order_items').where('order_id', orderId),
    ]);

    if (!order) {
      throw new NotFoundError(
        ErrorCode.INVOICE_ORDER_NOT_FOUND,
        `Order ${orderId} not found`,
        getUserMessage(ErrorCode.INVOICE_ORDER_NOT_FOUND),
        { orderId }
      );
    }

    const metadata = parseMetadata(order.metadata);
    const customerSnapshot = {
      first_name: metadata.billing_first_name,
      last_name: metadata.billing_last_name,
      company: metadata.billing_company,
      email: metadata.billing_email,
      phone: metadata.billing_phone,
      address_line1: metadata.billing_address_1,
      address_line2: metadata.billing_address_2,
      city: metadata.billing_city,
      postal_code: metadata.billing_postcode,
      state: metadata.billing_state,
      country: metadata.billing_country,
    };

    const invoiceItems: InvoiceItem[] = orderItems.map((item: any) => ({
      name: item.name,
      sku: item.sku,
      description: item.description,
      quantity: item.quantity,
      unit_price: parseFloat(item.unit_price),
      total_price: parseFloat(item.unit_price) * item.quantity,
      tax_rate: parseFloat(item.tax_rate) || 0,
      tax_amount: parseFloat(item.unit_price) * item.quantity * (parseFloat(item.tax_rate) || 0),
      metadata: parseMetadata(item.metadata),
    }));

    const input: CreateInvoiceInput = {
      tenant_id: order.tenant_id || undefined,
      order_id: orderId,
      type: InvoiceType.STANDARD,
      customer_snapshot: customerSnapshot,
      invoice_items: invoiceItems,
      subtotal: parseFloat(order.subtotal),
      tax_total: parseFloat(order.tax_total),
      shipping_total: parseFloat(order.shipping_total),
      discount_total: parseFloat(order.discount_total),
      grand_total: parseFloat(order.grand_total),
      currency: order.currency,
      metadata: { source_order_id: order.source_order_id, source: order.source },
    };

    const invoice = await invoiceRepository.create(input);

    await auditLogService.log({
      entity_type: 'invoice',
      entity_id: invoice.id,
      action: 'create',
      changed_by: changedBy,
      change_reason: 'Invoice created from order',
      metadata: { order_id: orderId, grand_total: invoice.grand_total },
    });

    logger.info('Invoice created from order', { invoiceId: invoice.id, orderId, grandTotal: invoice.grand_total });
    return invoice;
  }

  // ============================================================================
  // PRIVATE: Zentrale Status-Update Methode (DRY - eliminiert 3x duplizierten Code)
  // ============================================================================

  private async updateInvoiceStatus(
    id: string,
    newStatus: InvoiceStatus,
    updates: Record<string, any>,
    changedBy: string,
    changeReason: string,
    tenantId?: string,
    validateTransition: boolean = true
  ): Promise<Invoice> {
    // Repository filtert bereits nach tenantId - keine redundante Prüfung nötig
    const invoice = await invoiceRepository.findById(id, tenantId);
    if (!invoice) {
      throw new NotFoundError(ErrorCode.INVOICE_NOT_FOUND, `Invoice ${id} not found`, getUserMessage(ErrorCode.INVOICE_NOT_FOUND));
    }

    if (validateTransition && !isValidInvoiceStatusTransition(invoice.status, newStatus)) {
      throw new BusinessLogicError(
        ErrorCode.INVALID_STATUS_TRANSITION,
        `Cannot transition invoice ${id} from ${invoice.status} to ${newStatus}`,
        getUserMessage(ErrorCode.INVALID_STATUS_TRANSITION)
      );
    }

    const oldStatus = invoice.status;

    const updatedInvoice = await withTransaction(async (trx) => {
      let query = trx('invoices').where('id', id);
      if (tenantId) query = query.where('tenant_id', tenantId);

      const [updated] = await query
        .update({ status: newStatus, ...updates, updated_at: new Date() })
        .returning('*');

      if (!updated) throw new Error(`Failed to update invoice ${id}`);

      await invoiceStatusHistoryRepository.create(
        { invoice_id: id, old_status: oldStatus, new_status: newStatus, changed_by: changedBy, change_reason: changeReason },
        trx,
        invoice.tenant_id || undefined
      );

      return this.parseInvoiceRow(updated);
    }, { invoiceId: id, operation: `updateStatus:${newStatus}` });

    await auditLogService.log({
      entity_type: 'invoice',
      entity_id: id,
      action: 'update',
      field_name: 'status',
      old_value: oldStatus,
      new_value: newStatus,
      changed_by: changedBy,
      change_reason: changeReason,
    });

    logger.info(`Invoice status updated to ${newStatus}`, { invoiceId: id });
    return updatedInvoice;
  }

  private parseInvoiceRow(row: any): Invoice {
    return {
      ...row,
      customer_snapshot: typeof row.customer_snapshot === 'string' ? JSON.parse(row.customer_snapshot) : row.customer_snapshot,
      invoice_items: typeof row.invoice_items === 'string' ? JSON.parse(row.invoice_items) : row.invoice_items,
      metadata: typeof row.metadata === 'string' ? JSON.parse(row.metadata) : row.metadata,
      subtotal: parseFloat(row.subtotal),
      tax_total: parseFloat(row.tax_total),
      shipping_total: parseFloat(row.shipping_total),
      discount_total: parseFloat(row.discount_total),
      grand_total: parseFloat(row.grand_total),
    };
  }

  // ============================================================================
  // PUBLIC: Status-Methoden (nutzen zentrale updateInvoiceStatus)
  // ============================================================================

  async finalizeInvoice(id: string, changedBy: string = 'system', tenantId?: string): Promise<Invoice> {
    const invoiceNumber = await invoiceRepository.generateInvoiceNumber();
    
    const updatedInvoice = await this.updateInvoiceStatus(
      id,
      InvoiceStatus.ISSUED,
      { invoice_number: invoiceNumber, issued_at: new Date() },
      changedBy,
      'Invoice finalized',
      tenantId,
      false // Skip transition validation for finalize (DRAFT → ISSUED is always valid)
    );

    // Generate PDF (non-blocking)
    try {
      const pdfPath = await pdfService.generateInvoicePdf(updatedInvoice);
      await invoiceRepository.update(id, { pdf_path: pdfPath }, tenantId);
      updatedInvoice.pdf_path = pdfPath;

      // Send invoice email if customer has email address
      const customerEmail = updatedInvoice.customer_snapshot?.email;
      if (customerEmail && pdfPath) {
        const formattedTotal = new Intl.NumberFormat('de-DE', {
          style: 'currency',
          currency: updatedInvoice.currency || 'EUR',
        }).format(updatedInvoice.grand_total / 100);

        sendInvoiceEmail(
          customerEmail,
          invoiceNumber,
          id,
          pdfPath,
          updatedInvoice.tenant_id,
          formattedTotal
        ).catch((emailError: any) => {
          logger.error('Failed to send invoice email', {
            invoiceId: id,
            email: customerEmail,
            error: emailError.message,
          });
        });
      }
    } catch (error: any) {
      logger.error('Failed to generate PDF for invoice', { invoiceId: id, error: error.message });
    }

    return updatedInvoice;
  }

  async markAsPaid(id: string, changedBy: string = 'system', tenantId?: string): Promise<Invoice> {
    return this.updateInvoiceStatus(id, InvoiceStatus.PAID, { paid_at: new Date() }, changedBy, 'Invoice marked as paid', tenantId);
  }

  async cancelInvoice(id: string, reason: string, changedBy: string = 'system', tenantId?: string): Promise<Invoice> {
    return this.updateInvoiceStatus(id, InvoiceStatus.CANCELLED, {}, changedBy, reason, tenantId);
  }

  /**
   * Create credit note for an invoice
   */
  async createCreditNote(
    originalInvoiceId: string,
    changedBy: string = 'system'
  ): Promise<Invoice> {
    const originalInvoice = await invoiceRepository.findById(originalInvoiceId);
    if (!originalInvoice) {
      throw new Error(`Original invoice ${originalInvoiceId} not found`);
    }

    if (
      originalInvoice.status !== InvoiceStatus.ISSUED &&
      originalInvoice.status !== InvoiceStatus.PAID
    ) {
      throw new Error(
        `Cannot create credit note for invoice with status ${originalInvoice.status}`
      );
    }

    const input: CreateInvoiceInput = {
      order_id: originalInvoice.order_id,
      type: InvoiceType.CREDIT_NOTE,
      original_invoice_id: originalInvoiceId,
      customer_snapshot: originalInvoice.customer_snapshot,
      invoice_items: originalInvoice.invoice_items.map((item) => ({
        ...item,
        total_price: -item.total_price,
        tax_amount: -item.tax_amount,
      })),
      subtotal: -originalInvoice.subtotal,
      tax_total: -originalInvoice.tax_total,
      shipping_total: -originalInvoice.shipping_total,
      discount_total: -originalInvoice.discount_total,
      grand_total: -originalInvoice.grand_total,
      currency: originalInvoice.currency,
      metadata: {
        original_invoice_id: originalInvoiceId,
        original_invoice_number: originalInvoice.invoice_number,
      },
    };

    const creditNote = await invoiceRepository.create(input);

    // Audit log
    await auditLogService.log({
      entity_type: 'invoice',
      entity_id: creditNote.id,
      action: 'create',
      changed_by: changedBy,
      change_reason: 'Credit note created',
      metadata: {
        original_invoice_id: originalInvoiceId,
      },
    });

    logger.info('Credit note created', {
      creditNoteId: creditNote.id,
      originalInvoiceId,
    });

    return creditNote;
  }

  /**
   * Get invoice by ID
   */
  async getInvoiceById(id: string, tenantId?: string): Promise<Invoice | null> {
    return invoiceRepository.findById(id, tenantId);
  }

  /**
   * Get invoices by order ID
   */
  async getInvoicesByOrderId(orderId: string, tenantId?: string): Promise<Invoice[]> {
    return invoiceRepository.findByOrderId(orderId, tenantId);
  }

  /**
   * List invoices with filters
   */
  async listInvoices(filters: InvoiceFilters = {}, tenantId?: string): Promise<Invoice[]> {
    const filtersWithTenant = { ...filters };
    if (tenantId) {
      filtersWithTenant.tenant_id = tenantId;
    }
    return invoiceRepository.findAll(filtersWithTenant);
  }

  /**
   * Get invoice status history
   */
  async getInvoiceHistory(invoiceId: string) {
    return invoiceStatusHistoryRepository.getInvoiceHistory(invoiceId);
  }
}

export const invoiceService = new InvoiceService();
