/**
 * Statement Service
 * Generates monthly statements for tenants
 * 
 * Features:
 * - Monthly revenue summary
 * - Fee breakdown (3.9% + 0.50€ fixed)
 * - Transaction list
 * - GoBD-compliant format for German tenants
 */

import { randomUUID } from 'crypto';
import { db } from '../../../infrastructure/database';
import { logger } from '../../../infrastructure/logging/logger';
import {
  MonthlyStatement,
  StatementStatus,
  StatementLineItem,
  StatementSummary,
  GenerateStatementInput,
  FeeBreakdown,
} from '../models';
import { ledgerRepository } from '../../ledger/repositories';
import { tenantService } from '../../tenant/services';

/**
 * Platform fee configuration
 */
const PLATFORM_FEE_PERCENT = 3.9;
const PLATFORM_FEE_FIXED_CENTS = 50; // 0.50€ fixed fee per transaction

export class StatementService {
  /**
   * Generate monthly statement for a tenant
   */
  async generateStatement(input: GenerateStatementInput): Promise<MonthlyStatement> {
    const { tenant_id, year, month } = input;

    logger.info('Generating monthly statement', { tenant_id, year, month });

    // Get tenant info
    const tenant = await tenantService.getTenantById(tenant_id);
    if (!tenant) {
      throw new Error(`Tenant not found: ${tenant_id}`);
    }

    // Calculate period dates
    const periodStart = new Date(year, month - 1, 1, 0, 0, 0, 0);
    const periodEnd = new Date(year, month, 0, 23, 59, 59, 999); // Last day of month

    // Get ledger entries for the period
    const ledgerData = await ledgerRepository.calculateTenantRevenue(
      tenant_id,
      periodStart,
      periodEnd
    );

    // Get transaction count
    const transactions = await this.getTransactionsForPeriod(tenant_id, periodStart, periodEnd);

    // Calculate refunds
    const refunds = transactions.filter(t => t.type === 'refund');
    const refundAmount = refunds.reduce((sum, r) => sum + Math.abs(r.gross_amount), 0);

    // Create statement
    const statement: MonthlyStatement = {
      id: randomUUID(),
      tenant_id,
      tenant_name: tenant.name,
      period_year: year,
      period_month: month,
      period_start: periodStart,
      period_end: periodEnd,
      currency: 'EUR',
      gross_revenue: ledgerData.total_gross,
      platform_fee_total: ledgerData.total_platform_fees,
      processor_fee_total: ledgerData.total_processor_fees,
      net_payout: ledgerData.total_net,
      transaction_count: transactions.length,
      successful_transactions: transactions.filter(t => t.type === 'payment').length,
      refund_count: refunds.length,
      refund_amount: refundAmount,
      status: StatementStatus.GENERATED,
      generated_at: new Date(),
    };

    logger.info('Monthly statement generated', {
      statementId: statement.id,
      tenant_id,
      period: `${year}-${String(month).padStart(2, '0')}`,
      gross_revenue: statement.gross_revenue,
      platform_fee_total: statement.platform_fee_total,
      net_payout: statement.net_payout,
    });

    return statement;
  }

  /**
   * Get transactions for a period
   */
  async getTransactionsForPeriod(
    tenantId: string,
    startDate: Date,
    endDate: Date
  ): Promise<StatementLineItem[]> {
    // Get ledger entries
    const entries = await db('ledger_entries')
      .where('tenant_id', tenantId)
      .whereBetween('created_at', [startDate, endDate])
      .orderBy('created_at', 'asc');

    // Map to line items
    return entries.map((entry: any) => ({
      id: entry.id,
      statement_id: '', // Will be set when statement is created
      transaction_date: new Date(entry.created_at),
      order_id: entry.order_id || '',
      order_number: entry.metadata?.order_number,
      payment_id: entry.payment_id,
      customer_reference: this.anonymizeCustomer(entry.metadata?.customer_email),
      gross_amount: parseFloat(entry.gross_amount || 0),
      platform_fee: parseFloat(entry.platform_fee_amount || 0),
      net_amount: parseFloat(entry.net_amount_to_tenant || 0),
      currency: entry.currency || 'EUR',
      type: entry.entry_type === 'refund' ? 'refund' : 'payment',
      description: entry.metadata?.description,
    }));
  }

  /**
   * Get statement summaries for a tenant (for dashboard)
   */
  async getStatementSummaries(tenantId: string, limit: number = 12): Promise<StatementSummary[]> {
    const summaries: StatementSummary[] = [];
    const now = new Date();

    // Generate summaries for the last N months
    for (let i = 0; i < limit; i++) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const year = date.getFullYear();
      const month = date.getMonth() + 1;

      const periodStart = new Date(year, month - 1, 1);
      const periodEnd = new Date(year, month, 0, 23, 59, 59, 999);

      // Get data for this month
      const data = await ledgerRepository.calculateTenantRevenue(tenantId, periodStart, periodEnd);

      // Get transaction count
      const count = await db('ledger_entries')
        .where('tenant_id', tenantId)
        .whereBetween('created_at', [periodStart, periodEnd])
        .count('* as count')
        .first();

      const monthNames = [
        'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
        'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'
      ];

      summaries.push({
        period: `${year}-${String(month).padStart(2, '0')}`,
        period_display: `${monthNames[month - 1]} ${year}`,
        gross_revenue: data.total_gross,
        platform_fee_total: data.total_platform_fees,
        net_payout: data.total_net,
        transaction_count: parseInt(count?.count as string || '0', 10),
        status: StatementStatus.GENERATED,
        pdf_available: false, // Will be updated when PDF is generated
      });
    }

    return summaries;
  }

  /**
   * Calculate fee breakdown for a single transaction
   */
  calculateFeeBreakdown(amount: number): FeeBreakdown {
    const percentageFee = amount * (PLATFORM_FEE_PERCENT / 100);
    const percentageFeeCents = Math.ceil(percentageFee * 100);
    const finalFeeCents = percentageFeeCents + PLATFORM_FEE_FIXED_CENTS;

    return {
      fee_type: 'platform',
      description: 'Zahlungsgebühr (all-inclusive)',
      rate: `${PLATFORM_FEE_PERCENT}% + ${(PLATFORM_FEE_FIXED_CENTS / 100).toFixed(2)}€`,
      calculated_amount: finalFeeCents / 100,
      min_fee_applied: false, // No longer using minimum, always adding fixed fee
    };
  }

  /**
   * Get current month statement data (real-time)
   */
  async getCurrentMonthData(tenantId: string): Promise<{
    gross_revenue: number;
    platform_fee_total: number;
    net_payout: number;
    transaction_count: number;
    days_remaining: number;
  }> {
    const now = new Date();
    const periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const periodEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

    const data = await ledgerRepository.calculateTenantRevenue(tenantId, periodStart, periodEnd);
    
    const count = await db('ledger_entries')
      .where('tenant_id', tenantId)
      .whereBetween('created_at', [periodStart, periodEnd])
      .count('* as count')
      .first();

    const daysInMonth = periodEnd.getDate();
    const daysRemaining = daysInMonth - now.getDate();

    return {
      gross_revenue: data.total_gross,
      platform_fee_total: data.total_platform_fees,
      net_payout: data.total_net,
      transaction_count: parseInt(count?.count as string || '0', 10),
      days_remaining: daysRemaining,
    };
  }

  /**
   * Anonymize customer email for privacy
   */
  private anonymizeCustomer(email?: string): string {
    if (!email) return 'Anonym';
    
    const parts = email.split('@');
    if (parts.length !== 2) return 'Anonym';
    
    const name = parts[0];
    if (name.length <= 3) {
      return `${name[0]}***@${parts[1]}`;
    }
    
    return `${name.substring(0, 2)}***@${parts[1]}`;
  }
}

export const statementService = new StatementService();

