/**
 * Order Status History Repository
 * Data access layer for order_status_history table
 */

import { db } from '../../../infrastructure/database';
import { createId } from '../../../utils/id';
import { OrderStatusHistory, CreateOrderStatusHistoryInput } from '../models';

export class OrderStatusHistoryRepository {
  private readonly tableName = 'order_status_history';

  /**
   * Create a new status history entry
   * 
   * @param input - Status history input data
   * @param trx - Optional transaction object for atomic operations
   * @param tenantId - Optional tenant ID (if provided, skips Order lookup)
   */
  async create(
    input: CreateOrderStatusHistoryInput,
    trx?: any,
    tenantId?: string
  ): Promise<OrderStatusHistory> {
    // KISS: CUID statt UUID - konsistent mit auth.mojo
    // tenant_id muss aus Order geholt werden (NOT NULL Constraint) - außer wenn bereits bekannt
    let finalTenantId = tenantId;
    
    if (!finalTenantId) {
      // Wenn tenant_id nicht bekannt, aus Order holen
      const queryBuilder = trx ? trx('orders') : db('orders');
      const order = await queryBuilder.where({ id: input.order_id }).first();
      if (!order) {
        throw new Error(`Order ${input.order_id} not found`);
      }
      finalTenantId = order.tenant_id;
    }
    
    const queryBuilder = trx ? trx(this.tableName) : db(this.tableName);
    const [history] = await queryBuilder
      .insert({
        id: createId(), // KISS: CUID wird im Code generiert (konsistent mit anderen Tabellen)
        tenant_id: finalTenantId, // KISS: tenant_id ist NOT NULL - muss aus Order geholt werden
        order_id: input.order_id,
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
   * Get complete history for an order
   */
  async getOrderHistory(orderId: string): Promise<OrderStatusHistory[]> {
    const history = await db(this.tableName)
      .where({ order_id: orderId })
      .orderBy('changed_at', 'asc');

    return history.map((h) => this.mapToHistory(h));
  }

  /**
   * Get latest status change for an order
   */
  async getLatestChange(orderId: string): Promise<OrderStatusHistory | null> {
    const history = await db(this.tableName)
      .where({ order_id: orderId })
      .orderBy('changed_at', 'desc')
      .first();

    if (!history) {
      return null;
    }

    return this.mapToHistory(history);
  }

  /**
   * Map database row to OrderStatusHistory interface
   */
  private mapToHistory(row: any): OrderStatusHistory {
    return {
      id: row.id,
      order_id: row.order_id,
      old_status: row.old_status,
      new_status: row.new_status,
      changed_by: row.changed_by,
      change_reason: row.change_reason,
      metadata: typeof row.metadata === 'string' ? JSON.parse(row.metadata) : row.metadata,
      changed_at: new Date(row.changed_at),
    };
  }
}

export const orderStatusHistoryRepository = new OrderStatusHistoryRepository();
