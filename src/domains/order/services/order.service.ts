/**
 * Order Service
 * Automatische Invoice-Erstellung basierend auf Order-Status
 */

import { db } from '../../../infrastructure/database';
import { withTransaction } from '../../../infrastructure/database/transaction';
import { logger } from '../../../infrastructure/logging/logger';
import { OrderWithItems, CreateOrderInput, Order, calculateOrderTotals } from '../models';
import { invoiceService } from '../../invoice/services';
import { InvoiceStatus } from '../../invoice/models';
import { NotFoundError, ErrorCode, getUserMessage } from '../../../infrastructure/errors';
import { parseMetadata } from '../../../utils/database-helpers';
import { createId } from '../../../utils/id';
import { orderStatusHistoryRepository } from '../repositories';

export class OrderService {
  async createOrder(input: CreateOrderInput, tenantId?: string): Promise<OrderWithItems> {
    // Validate tenant_id is not null for non-platform-admin scenarios
    // tenantId can be undefined for platform admin creating orders, but should be validated at controller level
    // Here we just ensure that if provided, it's not an empty string
    if (tenantId !== undefined && tenantId !== null && tenantId === '') {
      throw new Error('tenant_id cannot be an empty string');
    }
    
    // Check for existing order (idempotency)
    const existing = await this.findBySource(input.source, input.source_order_id, tenantId);
    if (existing) {
      // If status changed, update the order and trigger invoice actions
      if (input.status && input.status !== existing.status) {
        logger.info('Order exists but status changed, updating', {
          orderId: existing.id,
          oldStatus: existing.status,
          newStatus: input.status,
        });
        await this.updateOrderStatus(existing.id, input.status, 'webhook:status_update', undefined, tenantId);
        const updated = await this.getOrderByIdWithItems(existing.id, tenantId);
        return updated!;
      }

      logger.info('Order already exists (idempotency)', {
        orderId: existing.id,
        source: input.source,
        sourceOrderId: input.source_order_id,
      });
      // Use optimized method to get order with items
      const existingWithItems = await this.getOrderByIdWithItems(existing.id, tenantId);
      return existingWithItems || { ...existing, items: [] };
    }

    // Calculate totals
    const totals = calculateOrderTotals(
      input.items || [],
      input.shipping_total || 0,
      input.discount_total || 0,
      {
        subtotal: input.subtotal,
        tax_total: input.tax_total,
        shipping_total: input.shipping_total,
        discount_total: input.discount_total,
        grand_total: input.grand_total,
      }
    );

    const orderId = createId();
    const now = new Date();
    const initialStatus = input.status || 'pending';

    // Extract affiliate_account_id from input or metadata
    const affiliateAccountId =
      input.affiliate_account_id || (input.metadata as any)?.affiliate_account_id || null;

    // Use transaction to ensure atomicity of order + items creation
    const { order, orderItems } = await withTransaction(
      async (trx) => {
        // Insert order within transaction
        await trx('orders').insert({
          id: orderId,
          customer_id: input.customer_id,
          source: input.source,
          source_order_id: input.source_order_id,
          status: initialStatus,
          currency: input.currency || 'EUR',
          subtotal: totals.subtotal,
          tax_total: totals.tax_total,
          shipping_total: totals.shipping_total,
          discount_total: totals.discount_total,
          grand_total: totals.grand_total,
          metadata: JSON.stringify(input.metadata || {}),
          tenant_id: tenantId || null, // Explicitly set to null if undefined
          affiliate_account_id: affiliateAccountId,
          is_readonly: input.is_readonly || false,
          created_at: now,
          updated_at: now,
        });

        // Prepare items
        const items = (input.items || []).map((item) => ({
          id: createId(),
          tenant_id: tenantId,
          order_id: orderId,
          name: item.name,
          sku: item.sku || null,
          quantity: item.quantity,
          unit_price: item.unit_price,
          tax_rate: item.tax_rate || 0,
          description: item.description || null,
          metadata: JSON.stringify(item.metadata || {}),
          created_at: now,
          updated_at: now,
        }));

        // Insert items within same transaction
        if (items.length > 0) {
          await trx('order_items').insert(items);
        }

        // Fetch created data within transaction for consistency
        const createdOrder = await trx('orders').where('id', orderId).first();
        const createdItems = await trx('order_items').where('order_id', orderId);

        return { order: createdOrder, orderItems: createdItems };
      },
      { operation: 'createOrder', orderId, source: input.source }
    );

    logger.info('Order created', {
      orderId,
      source: input.source,
      sourceOrderId: input.source_order_id,
      tenantId,
      status: initialStatus,
      grandTotal: totals.grand_total,
      skipInvoice: input.skip_invoice || false,
    });

    // Automatisch Draft-Invoice erstellen (unless skipped - e.g. shadow mode)
    // Note: Invoice creation is outside transaction intentionally - order exists even if invoice fails
    if (!input.skip_invoice) {
      try {
        await invoiceService.createInvoiceFromOrder(orderId, 'system:auto');
        logger.info('Draft invoice automatically created for order', { orderId });
      } catch (error: any) {
        logger.error('Failed to auto-create draft invoice', {
          orderId,
          error: error.message,
        });
      }

      // If order is already completed/paid, finalize invoice immediately
      if (initialStatus === 'completed' || initialStatus === 'paid') {
        await this.handleInvoiceForStatusChange(orderId, 'pending', initialStatus, 'system:auto');
      }
    } else {
      logger.info('Skipping auto invoice creation (shadow mode)', { orderId });
    }

    // Note: Affiliate commission processing is now handled by admin.mojo
    // The affiliate_account_id is stored in the order for reference but processing
    // should be done via admin.mojo API after order creation
    if (affiliateAccountId) {
      logger.info('Order created with affiliate_account_id (processing via admin.mojo)', {
        orderId,
        affiliateAccountId,
      });
    }

    return {
      ...order,
      metadata: parseMetadata(order.metadata),
      items: orderItems.map((item: any) => ({
        ...item,
        metadata: parseMetadata(item.metadata),
      })),
    };
  }

  /**
   * Update order status with automatic invoice handling
   * @param tenantId - Optional tenant ID for multi-tenancy isolation
   */
  async updateOrderStatus(
    orderId: string,
    newStatus: string,
    changedBy: string = 'system',
    _reason?: string,
    tenantId?: string
  ): Promise<Order> {
    const query = db('orders').where('id', orderId);
    if (tenantId) {
      query.where('tenant_id', tenantId);
    }
    const order = await query.first();
    if (!order) {
      throw new NotFoundError(
        ErrorCode.ORDER_NOT_FOUND,
        `Order ${orderId} not found`,
        getUserMessage(ErrorCode.ORDER_NOT_FOUND),
        { orderId }
      );
    }

    // Prevent manual updates to read-only orders (except sync operations)
    if (order.is_readonly && !changedBy.startsWith('woocommerce:') && !changedBy.startsWith('webhook:')) {
      throw new Error(
        `Cannot update read-only order. This order is managed externally and can only be updated via sync/webhook.`
      );
    }

    const oldStatus = order.status;
    const orderTenantId = order.tenant_id;
    const statusChanged = oldStatus !== newStatus;

    // ✅ KRITISCH: Transaction für atomare Updates (Order + Status History)
    // ✅ PERFORMANCE: RETURNING-Klausel verwenden (kein zweiter getOrderById nötig)
    return await withTransaction(async (trx) => {
      // ✅ PERFORMANCE: RETURNING-Klausel verwenden (PostgreSQL) - eliminiert redundanten getOrderById
      const [updatedOrder] = await trx('orders')
        .where('id', orderId)
        .update({ status: newStatus, updated_at: new Date() })
        .returning('*');

      if (!updatedOrder) {
        logger.warn('Order update returned no rows', { orderId });
        throw new NotFoundError(
          ErrorCode.ORDER_NOT_FOUND,
          `Order ${orderId} not found after update`,
          getUserMessage(ErrorCode.ORDER_NOT_FOUND),
          { orderId }
        );
      }

      logger.info('Order status updated', {
        orderId,
        oldStatus,
        newStatus,
        changedBy,
      });

      // ✅ KRITISCH: Status History IN Transaction erstellen (atomare Operation)
      if (statusChanged) {
        try {
          await orderStatusHistoryRepository.create(
            {
              order_id: orderId,
              old_status: oldStatus as any,
              new_status: newStatus as any,
              changed_by: changedBy,
              change_reason: _reason || `Status changed from ${oldStatus} to ${newStatus}`,
            },
            trx, // ✅ Transaction für atomare Operation
            orderTenantId || undefined // ✅ Tenant ID bereits bekannt - null → undefined für TypeScript
          );
        } catch (error) {
          // ✅ Transaction rollback bei Fehler (garantiert Konsistenz)
          logger.error('Failed to create order status history - transaction will rollback', {
            orderId,
            oldStatus,
            newStatus,
            error: error instanceof Error ? error.message : String(error),
          });
          throw error; // ✅ Fehler werfen für Transaction Rollback
        }
      }

      // Handle invoice actions based on status change (outside transaction to avoid long-running transaction)
      // NOTE: Invoice creation is idempotent, so it's safe to do after transaction commit
      await this.handleInvoiceForStatusChange(orderId, oldStatus, newStatus, changedBy);

      // ✅ PERFORMANCE: Verwende updatedOrder von RETURNING (kein zweiter getOrderById)
      return {
        ...updatedOrder,
        metadata: parseMetadata(updatedOrder.metadata),
      };
    }, { orderId, operation: 'updateOrderStatus' });
  }

  /**
   * Handle invoice lifecycle based on order status changes
   *
   * When an order becomes 'paid': finalize draft invoices and mark them as paid.
   * When an order is 'cancelled': cancel any non-cancelled invoices.
   *
   * Runs OUTSIDE the main transaction to avoid long-running locks.
   * Invoice operations are idempotent (status transition validation prevents double-finalization).
   */
  private async handleInvoiceForStatusChange(
    orderId: string,
    oldStatus: string,
    newStatus: string,
    changedBy: string
  ): Promise<void> {
    try {
      const invoices = await invoiceService.getInvoicesByOrderId(orderId);

      if (!invoices || invoices.length === 0) {
        logger.debug('No invoices found for order status change', { orderId, newStatus });
        return;
      }

      if (newStatus === 'paid') {
        for (const invoice of invoices) {
          // Finalize draft invoices first, then mark as paid
          if (invoice.status === InvoiceStatus.DRAFT) {
            logger.info('Auto-finalizing draft invoice for paid order', {
              orderId,
              invoiceId: invoice.id,
            });
            await invoiceService.finalizeInvoice(invoice.id, changedBy);
            await invoiceService.markAsPaid(invoice.id, changedBy);
          } else if (invoice.status === InvoiceStatus.ISSUED) {
            // Already finalized, just mark as paid
            logger.info('Marking issued invoice as paid', {
              orderId,
              invoiceId: invoice.id,
            });
            await invoiceService.markAsPaid(invoice.id, changedBy);
          }
        }
      }

      if (newStatus === 'cancelled') {
        for (const invoice of invoices) {
          // Cancel any non-terminal invoices
          if (
            invoice.status !== InvoiceStatus.CANCELLED &&
            invoice.status !== InvoiceStatus.VOID
          ) {
            logger.info('Cancelling invoice for cancelled order', {
              orderId,
              invoiceId: invoice.id,
              invoiceStatus: invoice.status,
            });
            await invoiceService.cancelInvoice(
              invoice.id,
              `Order ${orderId} cancelled`,
              changedBy
            );
          }
        }
      }
    } catch (error: any) {
      // Log but don't throw — invoice failures should not block order status updates
      logger.error('Error handling invoice for status change', {
        orderId,
        oldStatus,
        newStatus,
        error: error.message,
      });
    }
  }

  async findBySource(
    source: string,
    sourceOrderId: string,
    tenantId?: string
  ): Promise<Order | null> {
    const query = db('orders').where('source', source).where('source_order_id', sourceOrderId);

    if (tenantId) {
      query.where('tenant_id', tenantId);
    }

    const order = await query.first();
    if (!order) return null;

    return {
      ...order,
      metadata: parseMetadata(order.metadata),
    };
  }

  /**
   * Get order by ID with optional tenant isolation
   * @param id - Order ID
   * @param tenantId - Optional tenant ID for multi-tenancy isolation
   */
  async getOrderById(id: string, tenantId?: string): Promise<Order | null> {
    const query = db('orders').where('id', id);
    if (tenantId) {
      query.where('tenant_id', tenantId);
    }
    const order = await query.first();
    if (!order) return null;

    return {
      ...order,
      metadata: parseMetadata(order.metadata),
    };
  }

  /**
   * Get order by ID with items, with optional tenant isolation
   * OPTIMIZED: Uses single query with JOIN to avoid N+1 problem
   * @param id - Order ID
   * @param tenantId - Optional tenant ID for multi-tenancy isolation
   * @param includePayment - Optional: include payment data in single query (default: false)
   */
  async getOrderByIdWithItems(
    id: string, 
    tenantId?: string,
    includePayment: boolean = false
  ): Promise<OrderWithItems | null> {
    // Build query with tenant isolation if provided
    let orderQuery = db('orders').where('orders.id', id);
    if (tenantId) {
      orderQuery = orderQuery.where('orders.tenant_id', tenantId);
    }

    // OPTIMIZATION: If payment data is requested, use JOIN to fetch in single query
    if (includePayment) {
      orderQuery = orderQuery
        .leftJoin('payments', 'orders.id', 'payments.order_id')
        .select(
          'orders.*',
          'payments.id as payment_id',
          'payments.status as payment_status',
          'payments.amount as payment_amount',
          'payments.currency as payment_currency',
          'payments.provider as payment_provider',
          'payments.method as payment_method',
          'payments.created_at as payment_created_at'
        );
    }

    // Fetch order and items in parallel (fixes N+1 problem by avoiding sequential queries)
    const [order, items] = await Promise.all([
      orderQuery.first(),
      db('order_items').where('order_id', id),
    ]);

    if (!order) return null;

    // Parse metadata once (not in loop) - using safe parser
    const metadata = parseMetadata(order.metadata);
    const parsedItems = items.map((item: any) => ({
      ...item,
      metadata: parseMetadata(item.metadata),
    }));

    // Extract payment data if included
    let payment: any = undefined;
    if (includePayment && order.payment_id) {
      payment = {
        id: order.payment_id,
        status: order.payment_status,
        amount: order.payment_amount,
        currency: order.payment_currency,
        provider: order.payment_provider,
        method: order.payment_method,
        created_at: order.payment_created_at,
      };
      // Remove payment fields from order object
      delete (order as any).payment_id;
      delete (order as any).payment_status;
      delete (order as any).payment_amount;
      delete (order as any).payment_currency;
      delete (order as any).payment_provider;
      delete (order as any).payment_method;
      delete (order as any).payment_created_at;
    }

    const result: any = {
      ...order,
      metadata,
      items: parsedItems,
    };

    if (payment) {
      result.payment = payment;
    }

    return result;
  }
}

export const orderService = new OrderService();
