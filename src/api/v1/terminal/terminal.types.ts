/**
 * Terminal API Types
 * Type definitions for Stripe Terminal endpoints
 *
 * Supports:
 * - Physical card readers (Stripe Terminal hardware)
 * - Tap-to-Pay on iPhone/Android (mobile card payments via NFC)
 * - Stripe Connect for multi-tenant payments
 */

export interface CreateConnectionTokenRequest {
  location_id?: string;
}

export interface CreateConnectionTokenResponse {
  success: boolean;
  data: {
    secret: string;
    expires_at: number;
  };
}

export interface CreateTerminalPaymentIntentRequest {
  order_id: string;
  amount?: number; // Optional, can be calculated from order
  currency?: string; // Optional, defaults to order currency
  location_id?: string;
  reader_id?: string;
  metadata?: Record<string, any>;
}

export interface CreateTerminalPaymentIntentResponse {
  success: boolean;
  data: {
    payment_id: string; // HUB payment ID
    payment_intent_id: string; // Stripe Payment Intent ID
    client_secret: string; // For Terminal SDK confirmation
    connection_token: string;
    expires_at: number;
    // Stripe Connect fields (only present for multi-tenant payments)
    tenant_id?: string;
    destination_account_id?: string;
    application_fee_amount?: number; // Platform fee in cents
  };
}

export interface TerminalPaymentStatusResponse {
  success: boolean;
  data: {
    payment_id: string;
    payment_intent_id: string;
    status: string;
    amount: number;
    currency: string;
    // Stripe Connect fields
    tenant_id?: string;
    application_fee_amount?: number;
    net_amount_to_tenant?: number;
  };
}

/**
 * Capture Terminal Payment Request
 * Used to capture an authorized Terminal payment
 */
export interface CaptureTerminalPaymentRequest {
  amount?: number; // Optional: partial capture amount
}

export interface CaptureTerminalPaymentResponse {
  success: boolean;
  data: {
    payment_id: string;
    payment_intent_id: string;
    captured_amount: number;
    application_fee_amount?: number;
    status: string;
  };
}

/**
 * Cancel Terminal Payment Request
 * Used to cancel an uncaptured Terminal payment
 */
export interface CancelTerminalPaymentResponse {
  success: boolean;
  data: {
    payment_id: string;
    payment_intent_id: string;
    status: string;
  };
}
