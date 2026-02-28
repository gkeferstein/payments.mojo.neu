/**
 * Payment Status History Repository
 * Data access layer for payment_status_history table
 */

import { db } from '../../../infrastructure/database';
import { createId } from '../../../utils/id';
import { PaymentStatusHistory, CreatePaymentStatusHistoryInput } from '../models';

export class PaymentStatusHistoryRepository {
  private readonly tableName = 'payment_status_history';

  /**
   * Create a new status history entry
   * 
   * @param input - Status history input data
   * @param trx - Optional transaction object for atomic operations
   * @param tenantId - Optional tenant ID (if provided, skips Payment lookup)
   */
  async create(
    input: CreatePaymentStatusHistoryInput,
    trx?: any,
    tenantId?: string
  ): Promise<PaymentStatusHistory> {
    // KISS: CUID statt UUID - konsistent mit auth.mojo
    // tenant_id muss aus Payment geholt werden (NOT NULL Constraint) - außer wenn bereits bekannt
    let finalTenantId = tenantId;
    
    if (!finalTenantId) {
      // Wenn tenant_id nicht bekannt, aus Payment holen
      const queryBuilder = trx ? trx('payments') : db('payments');
      const payment = await queryBuilder.where({ id: input.payment_id }).first();
      if (!payment) {
        throw new Error(`Payment ${input.payment_id} not found`);
      }
      finalTenantId = payment.tenant_id;
    }
    
    const queryBuilder = trx ? trx(this.tableName) : db(this.tableName);
    const [history] = await queryBuilder
      .insert({
        id: createId(), // KISS: CUID wird im Code generiert (konsistent mit anderen Tabellen)
        tenant_id: finalTenantId, // KISS: tenant_id ist NOT NULL - muss aus Payment geholt werden
        payment_id: input.payment_id,
        old_status: input.old_status,
        new_status: input.new_status,
        changed_by: input.changed_by,
        change_reason: input.change_reason,
        provider: input.provider,
        provider_reference: input.provider_reference,
        metadata: input.metadata ? JSON.stringify(input.metadata) : '{}',
        changed_at: new Date(),
      })
      .returning('*');

    return this.mapToHistory(history);
  }

  /**
   * Get complete history for a payment
   */
  async findByPaymentId(paymentId: string): Promise<PaymentStatusHistory[]> {
    const histories = await db(this.tableName)
      .where({ payment_id: paymentId })
      .orderBy('changed_at', 'asc');

    return histories.map((h) => this.mapToHistory(h));
  }

  /**
   * Map database row to PaymentStatusHistory
   */
  private mapToHistory(row: any): PaymentStatusHistory {
    return {
      id: row.id,
      payment_id: row.payment_id,
      old_status: row.old_status,
      new_status: row.new_status,
      changed_by: row.changed_by,
      change_reason: row.change_reason,
      provider: row.provider,
      provider_reference: row.provider_reference,
      metadata: row.metadata
        ? typeof row.metadata === 'string'
          ? JSON.parse(row.metadata)
          : row.metadata
        : {},
      changed_at: row.changed_at,
    };
  }
}

export const paymentStatusHistoryRepository = new PaymentStatusHistoryRepository();
