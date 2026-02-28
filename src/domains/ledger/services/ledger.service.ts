/**
 * Ledger Service
 * Business logic layer for ledger operations
 * Handles creation and querying of ledger entries
 */

import { ledgerRepository } from '../repositories';
import { LedgerEntry, LedgerEntryType, LedgerEntryStatus } from '../models';
import { logger } from '../../../infrastructure/logging/logger';
import {
  NotFoundError,
  ValidationError,
  ErrorCode,
  getUserMessage,
} from '../../../infrastructure/errors';
import { auditLogService } from '../../../infrastructure/audit';

export class LedgerService {
  /**
   * Create a payment ledger entry
   * Called when a payment is created or succeeds
   */
  async createPaymentEntry(
    input: {
      tenant_id: string;
      payment_id: string;
      order_id: string;
      gross_amount: number;
      platform_fee_amount: number;
      processor_fee_amount: number;
      currency: string;
      metadata?: Record<string, any>;
    },
    requestId?: string,
    changedBy: string = 'system'
  ): Promise<LedgerEntry> {
    this.validateAmounts(input.gross_amount, input.platform_fee_amount, input.processor_fee_amount);

    const netAmountToTenant =
      input.gross_amount - input.platform_fee_amount - input.processor_fee_amount;

    const entry = await ledgerRepository.create({
      tenant_id: input.tenant_id,
      payment_id: input.payment_id,
      order_id: input.order_id,
      entry_type: LedgerEntryType.PAYMENT,
      gross_amount: input.gross_amount,
      platform_fee_amount: input.platform_fee_amount,
      processor_fee_amount: input.processor_fee_amount,
      net_amount_to_tenant: netAmountToTenant,
      currency: input.currency,
      status: LedgerEntryStatus.PENDING,
      metadata: input.metadata,
    });

    // Log creation to audit log
    await auditLogService.log({
      entity_type: 'ledger_entry',
      entity_id: entry.id,
      action: 'create',
      changed_by: changedBy,
      change_reason: 'Payment ledger entry created',
      request_id: requestId,
      metadata: {
        payment_id: input.payment_id,
        order_id: input.order_id,
        gross_amount: input.gross_amount,
        platform_fee_amount: input.platform_fee_amount,
      },
    });

    logger.info('Payment ledger entry created', {
      entryId: entry.id,
      paymentId: input.payment_id,
      tenantId: input.tenant_id,
    });

    return entry;
  }

  /**
   * Create a refund ledger entry
   * Called when a refund is processed
   */
  async createRefundEntry(
    input: {
      tenant_id: string;
      payment_id: string;
      order_id: string;
      refund_amount: number;
      platform_fee_refund: number;
      processor_fee_refund: number;
      currency: string;
      metadata?: Record<string, any>;
    },
    requestId?: string,
    changedBy: string = 'system'
  ): Promise<LedgerEntry> {
    this.validateAmounts(
      input.refund_amount,
      input.platform_fee_refund,
      input.processor_fee_refund
    );

    // Refunds are negative amounts
    const netRefundToTenant = -(
      input.refund_amount -
      input.platform_fee_refund -
      input.processor_fee_refund
    );

    const entry = await ledgerRepository.create({
      tenant_id: input.tenant_id,
      payment_id: input.payment_id,
      order_id: input.order_id,
      entry_type: LedgerEntryType.REFUND,
      gross_amount: -input.refund_amount, // Negative for refund
      platform_fee_amount: -input.platform_fee_refund, // Negative for refund
      processor_fee_amount: -input.processor_fee_refund, // Negative for refund
      net_amount_to_tenant: netRefundToTenant,
      currency: input.currency,
      status: LedgerEntryStatus.PENDING,
      metadata: input.metadata,
    });

    // Log creation to audit log
    await auditLogService.log({
      entity_type: 'ledger_entry',
      entity_id: entry.id,
      action: 'create',
      changed_by: changedBy,
      change_reason: 'Refund ledger entry created',
      request_id: requestId,
      metadata: {
        payment_id: input.payment_id,
        order_id: input.order_id,
        refund_amount: input.refund_amount,
      },
    });

    logger.info('Refund ledger entry created', {
      entryId: entry.id,
      paymentId: input.payment_id,
      tenantId: input.tenant_id,
    });

    return entry;
  }

  /**
   * Create a dispute ledger entry
   * Called when a dispute is created
   */
  async createDisputeEntry(
    input: {
      tenant_id: string;
      payment_id: string;
      order_id: string;
      dispute_amount: number;
      currency: string;
      metadata?: Record<string, any>;
    },
    requestId?: string,
    changedBy: string = 'system'
  ): Promise<LedgerEntry> {
    if (input.dispute_amount < 0) {
      throw new ValidationError(
        ErrorCode.VALIDATION_ERROR,
        'dispute_amount must be positive',
        getUserMessage(ErrorCode.VALIDATION_ERROR)
      );
    }

    // Disputes are negative amounts (money held)
    const entry = await ledgerRepository.create({
      tenant_id: input.tenant_id,
      payment_id: input.payment_id,
      order_id: input.order_id,
      entry_type: LedgerEntryType.DISPUTE,
      gross_amount: -input.dispute_amount, // Negative for dispute
      platform_fee_amount: 0, // Platform fee not affected by dispute
      processor_fee_amount: 0, // Processor fee not affected by dispute
      net_amount_to_tenant: -input.dispute_amount, // Full amount held
      currency: input.currency,
      status: LedgerEntryStatus.PENDING,
      metadata: input.metadata,
    });

    // Log creation to audit log
    await auditLogService.log({
      entity_type: 'ledger_entry',
      entity_id: entry.id,
      action: 'create',
      changed_by: changedBy,
      change_reason: 'Dispute ledger entry created',
      request_id: requestId,
      metadata: {
        payment_id: input.payment_id,
        order_id: input.order_id,
        dispute_amount: input.dispute_amount,
      },
    });

    logger.info('Dispute ledger entry created', {
      entryId: entry.id,
      paymentId: input.payment_id,
      tenantId: input.tenant_id,
    });

    return entry;
  }

  /**
   * Update ledger entry status
   */
  async updateEntryStatus(
    entryId: string,
    status: LedgerEntryStatus,
    requestId?: string,
    changedBy: string = 'system'
  ): Promise<LedgerEntry> {
    const entry = await ledgerRepository.findById(entryId);
    if (!entry) {
      throw new NotFoundError(
        ErrorCode.VALIDATION_ERROR,
        `Ledger entry ${entryId} not found`,
        getUserMessage(ErrorCode.VALIDATION_ERROR),
        { entryId }
      );
    }

    const updatedEntry = await ledgerRepository.update(entryId, {
      status,
      completed_at: status === LedgerEntryStatus.COMPLETED ? new Date() : undefined,
    });

    if (!updatedEntry) {
      throw new NotFoundError(
        ErrorCode.VALIDATION_ERROR,
        `Ledger entry ${entryId} not found`,
        getUserMessage(ErrorCode.VALIDATION_ERROR),
        { entryId }
      );
    }

    // Log status change to audit log
    await auditLogService.logStatusChange(
      'ledger_entry',
      entryId,
      entry.status,
      status,
      changedBy,
      'Ledger entry status updated',
      requestId
    );

    return updatedEntry;
  }

  /**
   * Get ledger entries for tenant
   */
  async getTenantLedger(
    tenantId: string,
    limit: number = 100,
    offset: number = 0
  ): Promise<LedgerEntry[]> {
    return await ledgerRepository.findByTenantId(tenantId, limit, offset);
  }

  /**
   * Get ledger entries for payment
   */
  async getPaymentLedger(paymentId: string): Promise<LedgerEntry[]> {
    return await ledgerRepository.findByPaymentId(paymentId);
  }

  /**
   * Get ledger entries for order
   */
  async getOrderLedger(orderId: string): Promise<LedgerEntry[]> {
    return await ledgerRepository.findByOrderId(orderId);
  }

  /**
   * Calculate tenant revenue
   */
  async calculateTenantRevenue(
    tenantId: string,
    startDate?: Date,
    endDate?: Date
  ): Promise<{
    total_gross: number;
    total_platform_fees: number;
    total_processor_fees: number;
    total_net: number;
  }> {
    return await ledgerRepository.calculateTenantRevenue(tenantId, startDate, endDate);
  }

  /**
   * Calculate platform revenue
   */
  async calculatePlatformRevenue(
    startDate?: Date,
    endDate?: Date
  ): Promise<{
    total_platform_fees: number;
    total_processor_fees: number;
  }> {
    return await ledgerRepository.calculatePlatformRevenue(startDate, endDate);
  }

  /**
   * Validate amounts
   */
  private validateAmounts(
    grossAmount: number,
    platformFeeAmount: number,
    processorFeeAmount: number
  ): void {
    if (grossAmount < 0) {
      throw new ValidationError(
        ErrorCode.VALIDATION_ERROR,
        'gross_amount must be non-negative',
        getUserMessage(ErrorCode.VALIDATION_ERROR)
      );
    }

    if (platformFeeAmount < 0) {
      throw new ValidationError(
        ErrorCode.VALIDATION_ERROR,
        'platform_fee_amount must be non-negative',
        getUserMessage(ErrorCode.VALIDATION_ERROR)
      );
    }

    if (processorFeeAmount < 0) {
      throw new ValidationError(
        ErrorCode.VALIDATION_ERROR,
        'processor_fee_amount must be non-negative',
        getUserMessage(ErrorCode.VALIDATION_ERROR)
      );
    }

    if (platformFeeAmount + processorFeeAmount > grossAmount) {
      throw new ValidationError(
        ErrorCode.VALIDATION_ERROR,
        'platform_fee_amount + processor_fee_amount cannot exceed gross_amount',
        getUserMessage(ErrorCode.VALIDATION_ERROR)
      );
    }
  }
}

export const ledgerService = new LedgerService();
