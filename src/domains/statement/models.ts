/**
 * Statement Domain Models
 * KISS: Alle Statement-bezogenen Types in einer Datei
 */

// ============================================================================
// ENUMS
// ============================================================================

export enum StatementStatus {
  DRAFT = 'draft',
  GENERATED = 'generated',
  FINALIZED = 'finalized',
  SENT = 'sent',
}

// ============================================================================
// INTERFACES
// ============================================================================

export interface MonthlyStatement {
  id: string;
  tenant_id: string;
  tenant_name: string;
  period_year: number;
  period_month: number;
  period_start: Date;
  period_end: Date;
  currency: string;
  gross_revenue: number;
  platform_fee_total: number;
  processor_fee_total: number;
  net_payout: number;
  transaction_count: number;
  successful_transactions: number;
  refund_count: number;
  refund_amount: number;
  status: StatementStatus;
  generated_at: Date;
  finalized_at?: Date;
  pdf_path?: string;
}

export interface StatementLineItem {
  id: string;
  statement_id: string;
  transaction_date: Date;
  order_id: string;
  order_number?: string;
  payment_id?: string;
  customer_reference?: string;
  gross_amount: number;
  platform_fee: number;
  net_amount: number;
  currency: string;
  type: 'payment' | 'refund' | 'adjustment';
  description?: string;
}

export interface StatementSummary {
  period: string;
  period_display: string;
  gross_revenue: number;
  platform_fee_total: number;
  net_payout: number;
  transaction_count: number;
  status: StatementStatus;
  pdf_available: boolean;
}

export interface GenerateStatementInput {
  tenant_id: string;
  year: number;
  month: number;
}

export interface FeeBreakdown {
  fee_type: 'platform';
  description: string;
  rate: string;
  calculated_amount: number;
  min_fee_applied: boolean;
}
