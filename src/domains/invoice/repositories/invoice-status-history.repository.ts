/**
 * Invoice Status History Repository
 * Data access layer for invoice_status_history table
 */

import { db } from '../../../infrastructure/database';
import { createId } from '../../../utils/id';
import { InvoiceStatusHistory, CreateInvoiceStatusHistoryInput } from '../models';

export class InvoiceStatusHistoryRepository {
  private readonly tableName = 'invoice_status_history';

  /**
   * Create a new history entry
   * 
   * @param input - Status history input data
   * @param trx - Optional transaction object for atomic operations
   * @param tenantId - Optional tenant ID (if provided, skips Invoice lookup)
   */
  async create(
    input: CreateInvoiceStatusHistoryInput,
    trx?: any,
    tenantId?: string
  ): Promise<InvoiceStatusHistory> {
    // KISS: CUID statt UUID - konsistent mit auth.mojo
    // tenant_id muss aus Invoice geholt werden (NOT NULL Constraint) - außer wenn bereits bekannt
    let finalTenantId = tenantId;
    
    if (!finalTenantId) {
      // Wenn tenant_id nicht bekannt, aus Invoice holen
      const queryBuilder = trx ? trx('invoices') : db('invoices');
      const invoice = await queryBuilder.where({ id: input.invoice_id }).first();
      if (!invoice) {
        throw new Error(`Invoice ${input.invoice_id} not found`);
      }
      finalTenantId = invoice.tenant_id;
    }
    
    const queryBuilder = trx ? trx(this.tableName) : db(this.tableName);
    const [history] = await queryBuilder
      .insert({
        id: createId(), // KISS: CUID wird im Code generiert (konsistent mit anderen Tabellen)
        tenant_id: finalTenantId, // KISS: tenant_id ist NOT NULL - muss aus Invoice geholt werden
        invoice_id: input.invoice_id,
        old_status: input.old_status,
        new_status: input.new_status,
        changed_by: input.changed_by,
        change_reason: input.change_reason,
        metadata: input.metadata ? JSON.stringify(input.metadata) : '{}',
      })
      .returning('*');

    return this.mapToHistory(history);
  }

  /**
   * Find all history entries for an invoice
   */
  async findByInvoiceId(invoiceId: string): Promise<InvoiceStatusHistory[]> {
    const histories = await db(this.tableName)
      .where({ invoice_id: invoiceId })
      .orderBy('changed_at', 'asc');
    return histories.map((h) => this.mapToHistory(h));
  }

  /**
   * Get invoice history
   */
  async getInvoiceHistory(invoiceId: string): Promise<InvoiceStatusHistory[]> {
    return this.findByInvoiceId(invoiceId);
  }

  /**
   * Map database row to InvoiceStatusHistory interface
   */
  private mapToHistory(row: any): InvoiceStatusHistory {
    return {
      id: row.id,
      invoice_id: row.invoice_id,
      old_status: row.old_status,
      new_status: row.new_status,
      changed_by: row.changed_by,
      change_reason: row.change_reason,
      metadata: typeof row.metadata === 'string' ? JSON.parse(row.metadata) : row.metadata,
      changed_at: new Date(row.changed_at),
    };
  }
}

export const invoiceStatusHistoryRepository = new InvoiceStatusHistoryRepository();
