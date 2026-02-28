/**
 * Ledger Repository
 * Data access layer for ledger_entries table
 * Implements Repository Pattern with CRUD operations
 */

import { db } from '../../../infrastructure/database';
import { createId } from '../../../utils/id';
import {
  LedgerEntry,
  CreateLedgerEntryInput,
  UpdateLedgerEntryInput,
  LedgerEntryStatus,
} from '../models';
import { parseMetadata, parseFloatSafe } from '../../../utils/database-helpers';

export class LedgerRepository {
  private readonly tableName = 'ledger_entries';

  /**
   * Create a new ledger entry
   * @param input Ledger entry input data
   * @param trx Optional transaction object for atomic operations
   */
  async create(input: CreateLedgerEntryInput, trx?: any): Promise<LedgerEntry> {
    const query = (trx || db)(this.tableName);
    // KISS: CUID statt UUID - konsistent mit auth.mojo
    const [entry] = await query
      .insert({
        id: createId(), // KISS: CUID wird im Code generiert (konsistent mit anderen Tabellen)
        tenant_id: input.tenant_id,
        payment_id: input.payment_id,
        order_id: input.order_id,
        entry_type: input.entry_type,
        gross_amount: input.gross_amount,
        platform_fee_amount: input.platform_fee_amount,
        processor_fee_amount: input.processor_fee_amount,
        net_amount_to_tenant: input.net_amount_to_tenant,
        currency: input.currency,
        status: input.status || LedgerEntryStatus.PENDING,
        metadata: input.metadata ? JSON.stringify(input.metadata) : '{}',
      })
      .returning('*');

    return this.mapToLedgerEntry(entry);
  }

  /**
   * Find ledger entry by ID
   */
  async findById(id: string): Promise<LedgerEntry | null> {
    const entry = await db(this.tableName).where({ id }).first();
    if (!entry) {
      return null;
    }
    return this.mapToLedgerEntry(entry);
  }

  /**
   * Find ledger entries by tenant ID
   */
  async findByTenantId(
    tenantId: string,
    limit: number = 100,
    offset: number = 0
  ): Promise<LedgerEntry[]> {
    const entries = await db(this.tableName)
      .where({ tenant_id: tenantId })
      .orderBy('created_at', 'desc')
      .limit(limit)
      .offset(offset);
    return entries.map((e) => this.mapToLedgerEntry(e));
  }

  /**
   * Find ledger entries by payment ID
   */
  async findByPaymentId(paymentId: string): Promise<LedgerEntry[]> {
    const entries = await db(this.tableName)
      .where({ payment_id: paymentId })
      .orderBy('created_at', 'desc');
    return entries.map((e) => this.mapToLedgerEntry(e));
  }

  /**
   * Find ledger entries by order ID
   */
  async findByOrderId(orderId: string): Promise<LedgerEntry[]> {
    const entries = await db(this.tableName)
      .where({ order_id: orderId })
      .orderBy('created_at', 'desc');
    return entries.map((e) => this.mapToLedgerEntry(e));
  }

  /**
   * Find ledger entries by type
   */
  async findByType(
    tenantId: string,
    entryType: string,
    limit: number = 100
  ): Promise<LedgerEntry[]> {
    const entries = await db(this.tableName)
      .where({ tenant_id: tenantId, entry_type: entryType })
      .orderBy('created_at', 'desc')
      .limit(limit);
    return entries.map((e) => this.mapToLedgerEntry(e));
  }

  /**
   * Find ledger entries by status
   */
  async findByStatus(
    tenantId: string,
    status: LedgerEntryStatus,
    limit: number = 100
  ): Promise<LedgerEntry[]> {
    const entries = await db(this.tableName)
      .where({ tenant_id: tenantId, status })
      .orderBy('created_at', 'desc')
      .limit(limit);
    return entries.map((e) => this.mapToLedgerEntry(e));
  }

  /**
   * Find ledger entries by date range
   */
  async findByDateRange(
    tenantId: string,
    startDate: Date,
    endDate: Date,
    limit: number = 1000
  ): Promise<LedgerEntry[]> {
    const entries = await db(this.tableName)
      .where({ tenant_id: tenantId })
      .whereBetween('created_at', [startDate, endDate])
      .orderBy('created_at', 'desc')
      .limit(limit);
    return entries.map((e) => this.mapToLedgerEntry(e));
  }

  /**
   * Update ledger entry
   * @param entryId Ledger entry ID to update
   * @param input Update input data
   * @param trx Optional transaction object for atomic operations
   */
  async update(
    entryId: string,
    input: UpdateLedgerEntryInput,
    trx?: any
  ): Promise<LedgerEntry | null> {
    const updateData: any = {
      updated_at: new Date(),
    };

    if (input.status) {
      updateData.status = input.status;
      if (input.status === LedgerEntryStatus.COMPLETED && !input.completed_at) {
        updateData.completed_at = new Date();
      }
    }

    if (input.completed_at) updateData.completed_at = input.completed_at;
    if (input.metadata) updateData.metadata = JSON.stringify(input.metadata);

    const query = (trx || db)(this.tableName);
    const [entry] = await query.where({ id: entryId }).update(updateData).returning('*');

    if (!entry) {
      return null;
    }

    return this.mapToLedgerEntry(entry);
  }

  /**
   * Calculate total revenue for tenant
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
    let query = db(this.tableName).where({
      tenant_id: tenantId,
      entry_type: 'payment',
      status: 'completed',
    });

    if (startDate && endDate) {
      query = query.whereBetween('created_at', [startDate, endDate]);
    }

    const result = await query
      .select(
        db.raw('COALESCE(SUM(gross_amount), 0) as total_gross'),
        db.raw('COALESCE(SUM(platform_fee_amount), 0) as total_platform_fees'),
        db.raw('COALESCE(SUM(processor_fee_amount), 0) as total_processor_fees'),
        db.raw('COALESCE(SUM(net_amount_to_tenant), 0) as total_net')
      )
      .first();

    return {
      total_gross: parseFloat(result?.total_gross || '0'),
      total_platform_fees: parseFloat(result?.total_platform_fees || '0'),
      total_processor_fees: parseFloat(result?.total_processor_fees || '0'),
      total_net: parseFloat(result?.total_net || '0'),
    };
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
    let query = db(this.tableName).where({ entry_type: 'payment', status: 'completed' });

    if (startDate && endDate) {
      query = query.whereBetween('created_at', [startDate, endDate]);
    }

    const result = await query
      .select(
        db.raw('COALESCE(SUM(platform_fee_amount), 0) as total_platform_fees'),
        db.raw('COALESCE(SUM(processor_fee_amount), 0) as total_processor_fees')
      )
      .first();

    return {
      total_platform_fees: parseFloat(result?.total_platform_fees || '0'),
      total_processor_fees: parseFloat(result?.total_processor_fees || '0'),
    };
  }

  /**
   * Map database row to LedgerEntry interface
   */
  private mapToLedgerEntry(row: any): LedgerEntry {
    return {
      id: row.id,
      tenant_id: row.tenant_id,
      payment_id: row.payment_id,
      order_id: row.order_id,
      entry_type: row.entry_type,
      gross_amount: parseFloatSafe(row.gross_amount),
      platform_fee_amount: parseFloatSafe(row.platform_fee_amount, 0),
      processor_fee_amount: parseFloatSafe(row.processor_fee_amount, 0),
      net_amount_to_tenant: parseFloatSafe(row.net_amount_to_tenant),
      currency: row.currency,
      status: row.status,
      metadata: parseMetadata(row.metadata),
      created_at: new Date(row.created_at),
      updated_at: new Date(row.updated_at),
      completed_at: row.completed_at ? new Date(row.completed_at) : undefined,
    };
  }
}

export const ledgerRepository = new LedgerRepository();
