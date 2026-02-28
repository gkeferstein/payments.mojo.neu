/**
 * Checkout Domain Models
 * KISS: Alle Checkout-bezogenen Types in einer Datei
 */

// ============================================================================
// ENUMS
// ============================================================================

export enum CheckoutStatus {
  PENDING = 'pending',
  PROCESSING = 'processing',
  COMPLETED = 'completed',
  EXPIRED = 'expired',
  CANCELLED = 'cancelled',
}

// ============================================================================
// CHECKOUT INTERFACES
// ============================================================================

export interface Checkout {
  id: string;
  order_id: string;
  payment_id: string;
  customer_id: string;
  channel: string;
  ui_mode: 'embedded' | 'redirect';
  status: CheckoutStatus;
  expires_at: Date;
  created_at: Date;
  updated_at: Date;
}

export interface CustomerInput {
  email: string;
  first_name?: string;
  last_name?: string;
  phone?: string;
  address?: {
    street?: string;
    city?: string;
    postal_code?: string;
    country?: string;
  };
}

export interface OrderItemInput {
  name: string;
  description?: string;
  quantity: number;
  unit_price: number;
  tax_rate?: number;
  sku?: string;
  metadata?: Record<string, any>;
}

export interface CreateCheckoutInput {
  channel: string;
  channel_order_id?: string;
  customer: CustomerInput;
  items: OrderItemInput[];
  currency?: string;
  payment: {
    provider: 'stripe' | 'btcpay';
    method?: string;
    ui_mode: 'embedded' | 'redirect';
  };
  return_urls: {
    success: string;
    cancel: string;
  };
  metadata?: Record<string, any>;
}

export interface CheckoutResponse {
  checkout_id: string;
  order_id: string;
  payment_id: string;
  customer_id: string;
  customer_email?: string;
  ui_mode: 'embedded' | 'redirect';
  client_secret?: string;
  publishable_key?: string;
  redirect_url?: string;
  expires_at: Date;
  status: string;
}

export interface CheckoutStatusResponse {
  checkout_id: string;
  order_id: string;
  status: string;
  amount: number;
  currency: string;
}
