/**
 * Payment Domain Models
 * KISS: Alle Payment-bezogenen Types in einer Datei
 */

// ============================================================================
// ENUMS
// ============================================================================

export enum PaymentStatus {
  PENDING = 'pending',
  PROCESSING = 'processing',
  REQUIRES_ACTION = 'requires_action',
  SUCCEEDED = 'succeeded',
  FAILED = 'failed',
  CANCELLED = 'cancelled',
  REFUNDED = 'refunded',
  DISPUTED = 'disputed',
}

export enum PaymentProvider {
  STRIPE = 'stripe',
  BTCPAY = 'btcpay',
  PAYPAL = 'paypal',
  SEPA = 'sepa',
  MANUAL = 'manual',
}

export enum PaymentMethod {
  CARD = 'card',
  SEPA_DEBIT = 'sepa_debit',
  PAYPAL = 'paypal',
  BITCOIN = 'bitcoin',
  BANK_TRANSFER = 'bank_transfer',
  CASH = 'cash',
}

// ============================================================================
// STATUS TRANSITIONS
// ============================================================================

export const PAYMENT_STATUS_TRANSITIONS: Record<PaymentStatus, PaymentStatus[]> = {
  [PaymentStatus.PENDING]: [PaymentStatus.PROCESSING, PaymentStatus.SUCCEEDED, PaymentStatus.FAILED, PaymentStatus.CANCELLED],
  [PaymentStatus.PROCESSING]: [PaymentStatus.SUCCEEDED, PaymentStatus.FAILED, PaymentStatus.REQUIRES_ACTION],
  [PaymentStatus.REQUIRES_ACTION]: [PaymentStatus.SUCCEEDED, PaymentStatus.FAILED, PaymentStatus.CANCELLED],
  [PaymentStatus.SUCCEEDED]: [PaymentStatus.REFUNDED, PaymentStatus.DISPUTED],
  [PaymentStatus.FAILED]: [PaymentStatus.PENDING],
  [PaymentStatus.CANCELLED]: [],
  [PaymentStatus.REFUNDED]: [],
  [PaymentStatus.DISPUTED]: [PaymentStatus.REFUNDED],
};

export function isValidPaymentStatusTransition(from: PaymentStatus, to: PaymentStatus): boolean {
  return PAYMENT_STATUS_TRANSITIONS[from]?.includes(to) ?? false;
}

// ============================================================================
// PAYMENT INTERFACES
// ============================================================================

export interface Payment {
  id: string;
  order_id: string;
  tenant_id: string | null;
  amount: number;
  currency: string;
  status: string;
  provider: string;
  method?: string;
  payment_method?: string;
  transaction_id?: string;
  provider_reference?: string;
  stripe_payment_intent_id?: string;
  stripe_connected_account_id?: string;
  platform_fee_amount?: number;
  processor_fee_amount?: number;
  net_amount_to_tenant?: number;
  failure_message?: string;
  failure_code?: string;
  refunded_amount?: number;
  metadata?: Record<string, any>;
  created_at: Date;
  updated_at: Date;
  completed_at?: Date;
}

export interface CreatePaymentInput {
  order_id: string;
  tenant_id: string;
  amount: number;
  currency: string;
  provider: string;
  method: string;
  transaction_id?: string;
  metadata?: Record<string, any>;
}

export interface UpdatePaymentInput {
  status?: string;
  transaction_id?: string;
  metadata?: Record<string, any>;
}

// ============================================================================
// STATUS HISTORY
// ============================================================================

export interface PaymentStatusHistory {
  id: string;
  payment_id: string;
  old_status?: PaymentStatus;
  new_status: PaymentStatus;
  changed_by: string;
  change_reason?: string;
  provider?: string;
  provider_reference?: string;
  metadata?: Record<string, any>;
  changed_at: Date;
}

export interface CreatePaymentStatusHistoryInput {
  payment_id: string;
  old_status?: PaymentStatus;
  new_status: PaymentStatus;
  changed_by: string;
  change_reason?: string;
  provider?: string;
  provider_reference?: string;
  metadata?: Record<string, any>;
}
