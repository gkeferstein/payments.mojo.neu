/**
 * Payment Service
 * Business logic for payment management
 *
 * Supports:
 * - Terminal payments (card_present / Tap-to-Pay)
 * - Stripe Connect for multi-tenant payments
 * - Platform fee calculation and tracking
 */

import { db } from '../../../infrastructure/database';
import { logger } from '../../../infrastructure/logging/logger';
import { Payment, PaymentStatus, isValidPaymentStatusTransition } from '../models';
import { parseMetadata } from '../../../utils/database-helpers';
import { createId } from '../../../utils/id';
import { paymentStatusHistoryRepository } from '../repositories';
import { withTransaction } from '../../../infrastructure/database/transaction';
import { stripeClient } from '../../../adapters/stripe';
import { auditLogService } from '../../../infrastructure/audit/audit-log.service';

/**
 * Input for creating a Terminal payment with Stripe Connect
 */
export interface CreateTerminalPaymentWithConnectInput {
  order_id: string;
  tenant_id: string;
  amount: number;
  currency: string;
  provider_reference: string; // Stripe Payment Intent ID
  client_secret: string;
  destination_account_id: string; // Stripe Connect Account ID
  application_fee_amount: number; // Platform fee in cents
  location_id?: string;
  reader_id?: string;
  metadata?: Record<string, any>;
}

/**
 * Allowed fields for payment updates
 * Prevents accidental updates to critical fields like id, order_id
 */
const ALLOWED_UPDATE_FIELDS = [
  'status',
  'provider_reference',
  'stripe_payment_intent_id',
  'stripe_connected_account_id',
  'platform_fee_amount',
  'processor_fee_amount',
  'net_amount_to_tenant',
  'refunded_amount',
  'completed_at',
  'failure_message',
  'failure_code',
  'metadata',
] as const;

export class PaymentService {
  /**
   * Update payment with specified fields
   * Only updates allowed fields to prevent accidental data corruption
   * Uses optimistic locking with updated_at to prevent race conditions
   * @param paymentId - Payment ID
   * @param data - Data to update
   * @param expectedUpdatedAt - Optional: expected updated_at timestamp for optimistic locking
   */
  async updatePayment(
    paymentId: string,
    data: Record<string, any>,
    expectedUpdatedAt?: Date
  ): Promise<Payment | null> {
    const payment = await this.getPaymentById(paymentId);
    if (!payment) {
      logger.warn('Payment not found for update', { paymentId });
      return null;
    }

    // Optimistic locking: if expectedUpdatedAt is provided, verify it matches
    if (expectedUpdatedAt && payment.updated_at) {
      const paymentUpdatedAt = payment.updated_at instanceof Date 
        ? payment.updated_at 
        : new Date(payment.updated_at);
      const expected = expectedUpdatedAt instanceof Date 
        ? expectedUpdatedAt 
        : new Date(expectedUpdatedAt);
      
      if (paymentUpdatedAt.getTime() !== expected.getTime()) {
        logger.warn('Payment was modified since last read (optimistic locking)', {
          paymentId,
          expectedUpdatedAt: expected.toISOString(),
          actualUpdatedAt: paymentUpdatedAt.toISOString(),
        });
        // Return null to indicate conflict - caller should retry
        return null;
      }
    }

    // Filter to only allowed fields
    const updateData: Record<string, any> = {};
    for (const key of Object.keys(data)) {
      if (ALLOWED_UPDATE_FIELDS.includes(key as any)) {
        // Handle metadata merging
        if (key === 'metadata' && data.metadata) {
          updateData.metadata = JSON.stringify({
            ...parseMetadata(payment.metadata),
            ...data.metadata,
          });
        } else {
          updateData[key] = data[key];
        }
      } else {
        logger.warn('Ignoring non-allowed field in payment update', { 
          paymentId, 
          field: key 
        });
      }
    }

    if (Object.keys(updateData).length === 0) {
      logger.debug('No valid fields to update for payment', { paymentId });
      return payment;
    }

    // Always update updated_at
    updateData.updated_at = new Date();

    // KISS: Status History explizit erstellen, wenn Status geändert wird (Trigger wurde entfernt - PostgreSQL kann keine CUIDs generieren)
    // payment.status ist string, daher casten wir es zu PaymentStatus
    const oldStatus = payment.status as PaymentStatus;
    const newStatus = updateData.status as PaymentStatus | undefined;
    const statusChanged = newStatus && oldStatus !== newStatus;
    const paymentTenantId = payment.tenant_id;

    // ✅ KRITISCH: Transaction für atomare Updates (Payment + Status History)
    // ✅ PERFORMANCE: RETURNING-Klausel verwenden (kein zweiter getPaymentById nötig)
    return await withTransaction(async (trx) => {
      // Use optimistic locking in WHERE clause if expectedUpdatedAt was provided
      const query = trx('payments').where('id', paymentId);
      if (expectedUpdatedAt && payment.updated_at) {
        query.where('updated_at', payment.updated_at);
      }

      // ✅ PERFORMANCE: RETURNING-Klausel verwenden (PostgreSQL) - eliminiert redundanten getPaymentById
      const [updatedPayment] = await query.update(updateData).returning('*');

      // Check if update succeeded (optimistic locking check)
      if (expectedUpdatedAt && !updatedPayment) {
        logger.warn('Payment update failed due to optimistic locking conflict', {
          paymentId,
          expectedUpdatedAt: expectedUpdatedAt.toISOString(),
        });
        return null;
      }

      logger.info('Payment updated', { 
        paymentId, 
        updatedFields: Object.keys(updateData).filter(k => k !== 'updated_at'),
      });

      // ✅ KRITISCH: Status History IN Transaction erstellen (atomare Operation)
      if (statusChanged && newStatus && updatedPayment) {
        try {
          await paymentStatusHistoryRepository.create(
            {
              payment_id: paymentId,
              old_status: oldStatus as PaymentStatus,
              new_status: newStatus as PaymentStatus,
              changed_by: 'system',
              change_reason: `Payment status updated via updatePayment`,
              provider: (payment as any).provider,
              provider_reference: (payment as any).provider_reference,
            },
            trx, // ✅ Transaction für atomare Operation
            paymentTenantId || undefined // ✅ Tenant ID bereits bekannt - null → undefined für TypeScript
          );
        } catch (error) {
          // ✅ Transaction rollback bei Fehler (garantiert Konsistenz)
          logger.error('Failed to create payment status history - transaction will rollback', {
            paymentId,
            oldStatus,
            newStatus,
            error: error instanceof Error ? error.message : String(error),
          });
          throw error; // ✅ Fehler werfen für Transaction Rollback
        }
      }

      // ✅ PERFORMANCE: Verwende updatedPayment von RETURNING (kein zweiter getPaymentById)
      return {
        ...updatedPayment,
        metadata: parseMetadata(updatedPayment.metadata),
      } as Payment;
    }, { paymentId, operation: 'updatePayment' });
  }

  /**
   * Get payment by ID with optional tenant isolation
   * @param paymentId - Payment ID
   * @param tenantId - Optional tenant ID for multi-tenancy isolation
   */
  async getPaymentById(paymentId: string, tenantId?: string): Promise<Payment | null> {
    const query = db('payments').where('id', paymentId);
    if (tenantId) {
      query.where('tenant_id', tenantId);
    }
    const payment = await query.first();
    return payment || null;
  }

  /**
   * Get payments by order ID with optional tenant isolation
   * @param orderId - Order ID
   * @param tenantId - Optional tenant ID for multi-tenancy isolation
   */
  async getPaymentsByOrderId(orderId: string, tenantId?: string): Promise<Payment[]> {
    const query = db('payments').where('order_id', orderId);
    if (tenantId) {
      query.where('tenant_id', tenantId);
    }
    return await query;
  }

  async updatePaymentStatus(
    paymentId: string,
    status: PaymentStatus,
    changedBy: string,
    _reason?: string,
    _requestId?: string
  ): Promise<Payment | null> {
    // KISS: Status History explizit erstellen (Trigger wurde entfernt - PostgreSQL kann keine CUIDs generieren)
    const payment = await this.getPaymentById(paymentId);
    if (!payment) {
      logger.warn('Payment not found for status update', { paymentId });
      return null;
    }

    // KISS: oldStatus als PaymentStatus casten (payment.status ist string)
    const oldStatus = payment.status as PaymentStatus;
    const paymentTenantId = payment.tenant_id;
    const statusChanged = oldStatus !== status;

    // ✅ KRITISCH: Transaction für atomare Updates (Payment + Status History)
    // ✅ PERFORMANCE: RETURNING-Klausel verwenden (kein zweiter getPaymentById nötig)
    return await withTransaction(async (trx) => {
      // ✅ PERFORMANCE: RETURNING-Klausel verwenden (PostgreSQL) - eliminiert redundanten getPaymentById
      const [updatedPayment] = await trx('payments')
        .where('id', paymentId)
        .update({
          status,
          updated_at: new Date(),
        })
        .returning('*');

      if (!updatedPayment) {
        logger.warn('Payment update returned no rows', { paymentId });
        return null;
      }

      logger.info('Payment status updated', { paymentId, oldStatus, newStatus: status, changedBy });

      // ✅ KRITISCH: Status History IN Transaction erstellen (atomare Operation)
      if (statusChanged) {
        try {
          await paymentStatusHistoryRepository.create(
            {
              payment_id: paymentId,
              old_status: oldStatus as PaymentStatus,
              new_status: status,
              changed_by: changedBy,
              change_reason: _reason || `Status changed from ${oldStatus} to ${status}`,
              provider: (payment as any).provider,
              provider_reference: (payment as any).provider_reference,
            },
            trx, // ✅ Transaction für atomare Operation
            paymentTenantId || undefined // ✅ Tenant ID bereits bekannt - null → undefined für TypeScript
          );
        } catch (error) {
          // ✅ Transaction rollback bei Fehler (garantiert Konsistenz)
          logger.error('Failed to create payment status history - transaction will rollback', {
            paymentId,
            oldStatus,
            newStatus: status,
            error: error instanceof Error ? error.message : String(error),
          });
          throw error; // ✅ Fehler werfen für Transaction Rollback
        }
      }

      // ✅ PERFORMANCE: Verwende updatedPayment von RETURNING (kein zweiter getPaymentById)
      return {
        ...updatedPayment,
        metadata: parseMetadata(updatedPayment.metadata),
      } as Payment;
    }, { paymentId, operation: 'updatePaymentStatus' });
  }

  /**
   * Get payment summary for order with optional tenant isolation
   * @param orderId - Order ID
   * @param tenantId - Optional tenant ID for multi-tenancy isolation
   */
  async getPaymentSummaryForOrder(
    orderId: string,
    tenantId?: string
  ): Promise<{ total_paid: number; total_pending: number; total_refunded: number }> {
    const payments = await this.getPaymentsByOrderId(orderId, tenantId);
    const total_paid = payments
      .filter((p) => p.status === PaymentStatus.SUCCEEDED)
      .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
    const total_pending = payments
      .filter((p) => p.status === PaymentStatus.PENDING)
      .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
    const total_refunded = payments
      .filter((p) => p.status === PaymentStatus.REFUNDED)
      .reduce((sum, p) => sum + (Number((p as any).refunded_amount) || 0), 0);
    return { total_paid, total_pending, total_refunded };
  }

  async createTerminalPayment(input: {
    order_id: string;
    amount: number;
    currency: string;
    payment_method: string;
    location_id?: string;
    reader_id?: string;
    metadata?: Record<string, any>;
  }): Promise<Payment> {
    const paymentId = createId();
    const now = new Date();
    
    // Get tenant_id from order (required - NOT NULL constraint)
    const order = await db('orders').where('id', input.order_id).first();
    if (!order) {
      throw new Error(`Order ${input.order_id} not found`);
    }
    if (!order.tenant_id) {
      throw new Error(`Order ${input.order_id} has no tenant_id`);
    }
    
    const payment = {
      id: paymentId,
      order_id: input.order_id,
      tenant_id: order.tenant_id, // ✅ Get from order (NOT NULL constraint)
      amount: input.amount,
      currency: input.currency,
      status: PaymentStatus.PENDING,
      provider: 'stripe',
      payment_method: input.payment_method,
      provider_reference: (input.metadata as any)?.payment_intent_id || null, // ✅ Extract from metadata if provided
      metadata: input.metadata || {},
      created_at: now,
      updated_at: now,
    };
    await db('payments').insert(payment);
    return payment as unknown as Payment;
  }

  /**
   * Create a Terminal payment with Stripe Connect
   * Used for multi-tenant payments where funds go to connected accounts
   *
   * Features:
   * - Tracks Stripe Connect destination account
   * - Stores platform fee information
   * - Supports Tap-to-Pay and physical card readers
   */
  async createTerminalPaymentWithConnect(
    input: CreateTerminalPaymentWithConnectInput
  ): Promise<Payment> {
    const paymentId = createId();
    const now = new Date();

    // Calculate net amount to tenant (amount - platform fee)
    const platformFeeEur = input.application_fee_amount / 100; // Convert cents to EUR
    const netAmountToTenant = input.amount - platformFeeEur;

    const payment = {
      id: paymentId,
      order_id: input.order_id,
      tenant_id: input.tenant_id,
      amount: input.amount,
      currency: input.currency,
      status: PaymentStatus.PENDING,
      provider: 'stripe',
      payment_method: 'card', // Terminal payments are always card
      provider_reference: input.provider_reference,
      // Stripe Connect fields
      stripe_payment_intent_id: input.provider_reference,
      stripe_connected_account_id: input.destination_account_id,
      platform_fee_amount: platformFeeEur,
      net_amount_to_tenant: netAmountToTenant,
      metadata: {
        ...input.metadata,
        // client_secret intentionally NOT stored — Stripe security best practice
        terminal_location_id: input.location_id || '',
        terminal_reader_id: input.reader_id || '',
        source: 'terminal_mobile',
      },
      created_at: now,
      updated_at: now,
    };

    await db('payments').insert(payment);

    logger.info('Terminal payment with Connect created', {
      paymentId,
      orderId: input.order_id,
      tenantId: input.tenant_id,
      amount: input.amount,
      platformFee: platformFeeEur,
      netToTenant: netAmountToTenant,
      destinationAccount: input.destination_account_id,
    });

    return payment as Payment;
  }

  /**
   * Update payment after successful Terminal capture
   */
  async updatePaymentAfterCapture(
    paymentId: string,
    capturedAmount: number,
    processorFee?: number
  ): Promise<Payment | null> {
    const payment = await this.getPaymentById(paymentId);
    if (!payment) return null;

    // KISS: oldStatus als PaymentStatus casten (payment.status ist string)
    const oldStatus = payment.status as PaymentStatus;
    const paymentTenantId = payment.tenant_id;

    const updateData: Record<string, any> = {
      status: PaymentStatus.SUCCEEDED,
      completed_at: new Date(),
      updated_at: new Date(),
    };

    // Update net amount if processor fee is provided
    if (processorFee !== undefined && payment.platform_fee_amount) {
      updateData.processor_fee_amount = processorFee;
      updateData.net_amount_to_tenant =
        payment.amount - payment.platform_fee_amount - processorFee;
    }

    // ✅ KRITISCH: Transaction für atomare Updates (Payment + Status History)
    // ✅ PERFORMANCE: RETURNING-Klausel verwenden (kein zweiter getPaymentById nötig)
    return await withTransaction(async (trx) => {
      // ✅ PERFORMANCE: RETURNING-Klausel verwenden (PostgreSQL) - eliminiert redundanten getPaymentById
      const [updatedPayment] = await trx('payments')
        .where('id', paymentId)
        .update(updateData)
        .returning('*');

      if (!updatedPayment) {
        logger.warn('Payment update returned no rows', { paymentId });
        return null;
      }

      logger.info('Payment captured successfully', {
        paymentId,
        capturedAmount,
        processorFee,
        oldStatus,
        newStatus: PaymentStatus.SUCCEEDED,
      });

      // ✅ KRITISCH: Status History IN Transaction erstellen (atomare Operation)
      // oldStatus ist i.d.R. PENDING, daher wird immer History erstellt
      try {
        await paymentStatusHistoryRepository.create(
          {
            payment_id: paymentId,
            old_status: oldStatus as PaymentStatus,
            new_status: PaymentStatus.SUCCEEDED,
            changed_by: 'system',
            change_reason: 'Payment captured successfully',
            provider: (payment as any).provider,
            provider_reference: (payment as any).provider_reference,
          },
          trx, // ✅ Transaction für atomare Operation
          paymentTenantId || undefined // ✅ Tenant ID bereits bekannt - null → undefined für TypeScript
        );
      } catch (error) {
        // ✅ Transaction rollback bei Fehler (garantiert Konsistenz)
        logger.error('Failed to create payment status history after capture - transaction will rollback', {
          paymentId,
          oldStatus,
          error: error instanceof Error ? error.message : String(error),
        });
        throw error; // ✅ Fehler werfen für Transaction Rollback
      }

      // ✅ PERFORMANCE: Verwende updatedPayment von RETURNING (kein zweiter getPaymentById)
      return {
        ...updatedPayment,
        metadata: parseMetadata(updatedPayment.metadata),
      } as Payment;
    }, { paymentId, operation: 'updatePaymentAfterCapture' });
  }

  /**
   * Cancel a pending Terminal payment
   */
  async cancelTerminalPayment(paymentId: string, reason?: string): Promise<Payment | null> {
    const payment = await this.getPaymentById(paymentId);
    if (!payment) return null;

    // KISS: oldStatus vor Check speichern, damit TypeScript den Typ nicht narrowed
    // payment.status ist string, daher casten wir es zu PaymentStatus
    const oldStatus = payment.status as PaymentStatus;

    // KISS: Prüfe Status - payment.status ist string, muss zu PaymentStatus gecastet werden
    if ((payment.status as PaymentStatus) !== PaymentStatus.PENDING) {
      logger.warn('Cannot cancel non-pending payment', {
        paymentId,
        currentStatus: payment.status,
      });
      return payment;
    }

    const paymentTenantId = payment.tenant_id;

    // ✅ KRITISCH: Transaction für atomare Updates (Payment + Status History)
    // ✅ PERFORMANCE: RETURNING-Klausel verwenden (kein zweiter getPaymentById nötig)
    return await withTransaction(async (trx) => {
      // ✅ PERFORMANCE: RETURNING-Klausel verwenden (PostgreSQL) - eliminiert redundanten getPaymentById
      const [updatedPayment] = await trx('payments')
        .where('id', paymentId)
        .update({
          status: PaymentStatus.CANCELLED,
          failure_message: reason || 'Payment cancelled',
          updated_at: new Date(),
        })
        .returning('*');

      if (!updatedPayment) {
        logger.warn('Payment update returned no rows', { paymentId });
        return null;
      }

      logger.info('Terminal payment cancelled', {
        paymentId,
        reason,
        oldStatus,
        newStatus: PaymentStatus.CANCELLED,
      });

      // ✅ KRITISCH: Status History IN Transaction erstellen (atomare Operation)
      // oldStatus ist PENDING (siehe Check oben), daher wird immer History erstellt
      try {
        await paymentStatusHistoryRepository.create(
          {
            payment_id: paymentId,
            old_status: oldStatus as PaymentStatus,
            new_status: PaymentStatus.CANCELLED,
            changed_by: 'system',
            change_reason: reason || 'Payment cancelled',
            provider: (payment as any).provider,
            provider_reference: (payment as any).provider_reference,
          },
          trx, // ✅ Transaction für atomare Operation
          paymentTenantId || undefined // ✅ Tenant ID bereits bekannt - null → undefined für TypeScript
        );
      } catch (error) {
        // ✅ Transaction rollback bei Fehler (garantiert Konsistenz)
        logger.error('Failed to create payment status history after cancellation - transaction will rollback', {
          paymentId,
          oldStatus,
          error: error instanceof Error ? error.message : String(error),
        });
        throw error; // ✅ Fehler werfen für Transaction Rollback
      }

      // ✅ PERFORMANCE: Verwende updatedPayment von RETURNING (kein zweiter getPaymentById)
      return {
        ...updatedPayment,
        metadata: parseMetadata(updatedPayment.metadata),
      } as Payment;
    }, { paymentId, operation: 'cancelTerminalPayment' });
  }

  /**
   * List payments with optional tenant isolation and filtering
   * @param tenantId - Optional tenant ID for multi-tenancy isolation
   * @param filters - Optional filters (status, order_id, etc.)
   * @param pagination - Optional pagination (limit, offset)
   */
  async listPayments(
    tenantId?: string,
    filters?: {
      status?: PaymentStatus;
      order_id?: string;
      provider?: string;
      from_date?: Date;
      to_date?: Date;
    },
    pagination?: {
      limit?: number;
      offset?: number;
    }
  ): Promise<{ payments: Payment[]; total: number }> {
    const query = db('payments');

    // Tenant isolation
    if (tenantId) {
      query.where('tenant_id', tenantId);
    }

    // Apply filters
    if (filters?.status) {
      query.where('status', filters.status);
    }
    if (filters?.order_id) {
      query.where('order_id', filters.order_id);
    }
    if (filters?.provider) {
      query.where('provider', filters.provider);
    }
    if (filters?.from_date) {
      query.where('created_at', '>=', filters.from_date);
    }
    if (filters?.to_date) {
      query.where('created_at', '<=', filters.to_date);
    }

    // Get total count before pagination
    const totalResult = await query.clone().count('* as count').first();
    const total = parseInt((totalResult?.count as string) || '0', 10);

    // Apply pagination
    if (pagination?.limit) {
      query.limit(pagination.limit);
    }
    if (pagination?.offset) {
      query.offset(pagination.offset);
    }

    // Order by created_at descending (newest first)
    query.orderBy('created_at', 'desc');

    const payments = await query;

    return {
      payments: payments.map((p) => ({
        ...p,
        metadata: parseMetadata(p.metadata),
      })) as Payment[],
      total,
    };
  }

  /**
   * Create a generic payment (not Terminal-specific)
   * Used for online payments, checkout sessions, etc.
   * Supports Stripe Connect fields for multi-tenant payments
   */
  async createPayment(input: {
    order_id: string;
    tenant_id?: string;
    amount: number;
    currency: string;
    provider: string;
    method?: string;
    provider_reference?: string;
    status?: PaymentStatus;
    metadata?: Record<string, any>;
    // Stripe Connect fields (optional)
    stripe_payment_intent_id?: string;
    stripe_connected_account_id?: string;
    platform_fee_amount?: number;
    processor_fee_amount?: number;
    net_amount_to_tenant?: number;
  }): Promise<Payment> {
    const paymentId = createId();
    const now = new Date();

    // Extract Stripe Connect fields from metadata if provided
    const metadata = input.metadata || {};
    const stripePaymentIntentId = input.stripe_payment_intent_id || metadata.stripe_payment_intent_id;
    const stripeConnectedAccountId = input.stripe_connected_account_id || metadata.stripe_connected_account_id;
    const platformFeeAmount = input.platform_fee_amount ?? metadata.platform_fee_amount;
    const processorFeeAmount = input.processor_fee_amount ?? metadata.processor_fee_amount;
    const netAmountToTenant = input.net_amount_to_tenant ?? metadata.net_amount_to_tenant;

    // Clean metadata (remove Stripe Connect fields that are stored separately)
    const cleanMetadata = { ...metadata };
    delete cleanMetadata.stripe_payment_intent_id;
    delete cleanMetadata.stripe_connected_account_id;
    delete cleanMetadata.platform_fee_amount;
    delete cleanMetadata.processor_fee_amount;
    delete cleanMetadata.net_amount_to_tenant;
    delete cleanMetadata.client_secret; // Never store client_secret

    const payment = {
      id: paymentId,
      order_id: input.order_id,
      tenant_id: input.tenant_id || null,
      amount: input.amount,
      currency: input.currency,
      status: input.status || PaymentStatus.PENDING,
      provider: input.provider,
      payment_method: input.method || null,
      provider_reference: input.provider_reference || stripePaymentIntentId || null,
      // Stripe-specific fields
      stripe_payment_intent_id: stripePaymentIntentId || null,
      // Stripe Connect fields
      stripe_connected_account_id: stripeConnectedAccountId || null,
      platform_fee_amount: platformFeeAmount || null,
      processor_fee_amount: processorFeeAmount || null,
      net_amount_to_tenant: netAmountToTenant || null,
      metadata: Object.keys(cleanMetadata).length > 0 ? JSON.stringify(cleanMetadata) : null,
      created_at: now,
      updated_at: now,
    };

    await db('payments').insert(payment);

    logger.info('Payment created', {
      paymentId,
      orderId: input.order_id,
      tenantId: input.tenant_id,
      amount: input.amount,
      provider: input.provider,
      stripeConnectedAccountId: stripeConnectedAccountId || undefined,
      platformFeeAmount: platformFeeAmount || undefined,
    });

    return {
      ...payment,
      metadata: cleanMetadata,
    } as Payment;
  }

  /**
   * Get payment status history
   * @param paymentId - Payment ID
   * @param tenantId - Optional tenant ID for multi-tenancy isolation
   */
  async getPaymentHistory(
    paymentId: string,
    tenantId?: string
  ): Promise<Array<{ status: string; changed_at: Date; changed_by?: string; reason?: string }>> {
    // First verify payment exists and belongs to tenant
    const payment = await this.getPaymentById(paymentId, tenantId);
    if (!payment) {
      return [];
    }

    // Get status history from payment_status_history table
    const query = db('payment_status_history').where('payment_id', paymentId).orderBy('changed_at', 'desc');

    const history = await query;

    return history.map((h) => ({
      status: h.status,
      changed_at: h.changed_at,
      changed_by: h.changed_by || undefined,
      reason: h.reason || undefined,
    }));
  }

  /**
   * Initiate a refund for a payment via Stripe
   * Supports partial refunds (specific amount) and full refunds (no amount = full)
   *
   * @param paymentId - Payment ID to refund
   * @param tenantId - Tenant ID for isolation
   * @param options - Refund options (amount, reason)
   * @param changedBy - User/system initiating the refund
   * @returns Updated payment or throws error
   */
  async refundPayment(
    paymentId: string,
    tenantId: string | undefined,
    options: { amount?: number; reason?: string },
    changedBy: string
  ): Promise<Payment> {
    // 1. Load and validate payment
    const payment = await this.getPaymentById(paymentId, tenantId);
    if (!payment) {
      throw new Error('Payment not found');
    }

    const currentStatus = payment.status as PaymentStatus;
    if (!isValidPaymentStatusTransition(currentStatus, PaymentStatus.REFUNDED)) {
      throw new Error(
        `Cannot refund payment in status "${currentStatus}". Only succeeded or disputed payments can be refunded.`
      );
    }

    // 2. Determine refund amount (cents for Stripe)
    const paymentAmountCents = Math.round(Number(payment.amount) * 100);
    const alreadyRefundedCents = Math.round(Number(payment.refunded_amount || 0) * 100);
    const maxRefundableCents = paymentAmountCents - alreadyRefundedCents;

    if (maxRefundableCents <= 0) {
      throw new Error('Payment has already been fully refunded');
    }

    const refundAmountCents = options.amount
      ? Math.round(options.amount * 100)
      : maxRefundableCents; // Full refund if no amount specified

    if (refundAmountCents <= 0) {
      throw new Error('Refund amount must be greater than 0');
    }
    if (refundAmountCents > maxRefundableCents) {
      throw new Error(
        `Refund amount (${(refundAmountCents / 100).toFixed(2)}) exceeds refundable balance (${(maxRefundableCents / 100).toFixed(2)})`
      );
    }

    // 3. Resolve Stripe Payment Intent ID
    const paymentIntentId =
      payment.stripe_payment_intent_id || payment.provider_reference;
    if (!paymentIntentId) {
      throw new Error(
        'No Stripe Payment Intent ID found on this payment. Manual refund required.'
      );
    }

    // 4. Call Stripe Refunds API
    const stripe = stripeClient();
    const stripeOptions: Record<string, string> = {};
    if (payment.stripe_connected_account_id) {
      stripeOptions.stripeAccount = payment.stripe_connected_account_id;
    }

    let stripeRefund;
    try {
      stripeRefund = await stripe.refunds.create(
        {
          payment_intent: paymentIntentId,
          amount: refundAmountCents,
          reason: options.reason === 'duplicate'
            ? 'duplicate'
            : options.reason === 'fraudulent'
              ? 'fraudulent'
              : 'requested_by_customer',
          metadata: {
            mojo_payment_id: paymentId,
            initiated_by: changedBy,
            ...(options.reason ? { mojo_reason: options.reason } : {}),
          },
        },
        stripeOptions
      );
    } catch (error: any) {
      logger.error('Stripe refund creation failed', {
        paymentId,
        paymentIntentId,
        refundAmountCents,
        error: error.message,
        stripeCode: error.code,
      });
      throw new Error(`Stripe refund failed: ${error.message}`);
    }

    // 5. Update payment record atomically
    const newRefundedAmount =
      Number(payment.refunded_amount || 0) + refundAmountCents / 100;
    const isFullyRefunded = Math.round(newRefundedAmount * 100) >= paymentAmountCents;
    const newStatus = isFullyRefunded ? PaymentStatus.REFUNDED : currentStatus;

    const updatedPayment = await withTransaction(async (trx) => {
      const [updated] = await trx('payments')
        .where('id', paymentId)
        .update({
          refunded_amount: newRefundedAmount,
          status: newStatus,
          updated_at: new Date(),
          metadata: JSON.stringify({
            ...parseMetadata(payment.metadata),
            last_refund_id: stripeRefund.id,
            last_refund_amount: refundAmountCents / 100,
            last_refund_at: new Date().toISOString(),
          }),
        })
        .returning('*');

      if (!updated) {
        throw new Error('Failed to update payment after refund');
      }

      // Create status history entry if status changed
      if (newStatus !== currentStatus) {
        await paymentStatusHistoryRepository.create(
          {
            payment_id: paymentId,
            old_status: currentStatus,
            new_status: newStatus,
            changed_by: changedBy,
            change_reason: options.reason || `Refund of ${(refundAmountCents / 100).toFixed(2)} ${payment.currency}`,
            provider: 'stripe',
            provider_reference: stripeRefund.id,
          },
          trx,
          payment.tenant_id || undefined
        );
      }

      return {
        ...updated,
        metadata: parseMetadata(updated.metadata),
      } as Payment;
    }, { paymentId, operation: 'refundPayment' });

    // 6. Audit log
    auditLogService.log({
      entity_type: 'payment',
      entity_id: paymentId,
      action: 'amount_change',
      field_name: 'refunded_amount',
      old_value: String(payment.refunded_amount || 0),
      new_value: String(newRefundedAmount),
      changed_by: changedBy,
      change_reason: options.reason || 'Refund initiated',
      metadata: {
        stripe_refund_id: stripeRefund.id,
        refund_amount: refundAmountCents / 100,
        is_full_refund: isFullyRefunded,
      },
    });

    logger.info('Refund processed successfully', {
      paymentId,
      stripeRefundId: stripeRefund.id,
      refundAmount: refundAmountCents / 100,
      newRefundedTotal: newRefundedAmount,
      isFullyRefunded,
      changedBy,
    });

    return updatedPayment;
  }
}

export const paymentService = new PaymentService();
