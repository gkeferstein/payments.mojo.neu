/**
 * Ledger Domain Models
 * KISS: Alle Ledger-bezogenen Types in einer Datei
 */

// ============================================================================
// ENUMS
// ============================================================================

export enum LedgerEntryType {
  PAYMENT = 'payment',
  REFUND = 'refund',
  DISPUTE = 'dispute',
  FEE = 'fee',
}

export enum LedgerEntryStatus {
  PENDING = 'pending',
  COMPLETED = 'completed',
  REVERSED = 'reversed',
}

// ============================================================================
// INTERFACES
// ============================================================================

export interface LedgerEntry {
  id: string;
  tenant_id: string;
  payment_id?: string;
  order_id?: string;
  entry_type: LedgerEntryType;
  gross_amount: number;
  platform_fee_amount: number;
  processor_fee_amount: number;
  net_amount_to_tenant: number;
  currency: string;
  status: LedgerEntryStatus;
  metadata?: Record<string, any>;
  created_at: Date;
  updated_at: Date;
  completed_at?: Date;
}

export interface CreateLedgerEntryInput {
  tenant_id: string;
  payment_id?: string;
  order_id?: string;
  entry_type: LedgerEntryType;
  gross_amount: number;
  platform_fee_amount: number;
  processor_fee_amount: number;
  net_amount_to_tenant: number;
  currency: string;
  status?: LedgerEntryStatus;
  metadata?: Record<string, any>;
}

export interface UpdateLedgerEntryInput {
  status?: LedgerEntryStatus;
  completed_at?: Date;
  metadata?: Record<string, any>;
}
