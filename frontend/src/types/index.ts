/**
 * Type definitions for payments.mojo
 * Consolidated from index.ts, navigation.ts, help.ts
 */

// =============================================================================
// Order & Payment Types
// =============================================================================

export interface Order {
  id: string;
  customer_id?: string;
  source: string;
  source_order_id: string;
  status: OrderStatus;
  currency: string;
  subtotal: number;
  tax_total: number;
  shipping_total: number;
  discount_total: number;
  grand_total: number;
  totals?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  is_readonly?: boolean; // True for orders imported from external systems (e.g. WooCommerce)
  is_demo?: boolean; // True for demo/sample data created during onboarding
  created_at: string;
  updated_at: string;
  items?: OrderItem[];
}

export interface OrderItem {
  id: string;
  order_id: string;
  name: string;
  sku?: string;
  description?: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  tax_rate: number;
  tax_amount: number;
  metadata?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface Payment {
  id: string;
  order_id: string;
  provider: PaymentProvider;
  provider_reference?: string;
  payment_method?: string;
  status: PaymentStatus;
  amount: number;
  currency: string;
  refunded_amount: number;
  failure_message?: string;
  failure_code?: string;
  redirect_url?: string;
  success_url?: string;
  cancel_url?: string;
  metadata?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  completed_at?: string;
}

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'paid'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'completed'
  | 'refunded';

export type PaymentStatus =
  | 'pending'
  | 'processing'
  | 'requires_action'
  | 'succeeded'
  | 'failed'
  | 'cancelled'
  | 'completed'
  | 'refunded';

export type PaymentProvider = 'stripe' | 'btcpay' | 'paypal' | 'sepa' | 'manual';

export interface OrderStatusHistory {
  id: string;
  order_id: string;
  old_status?: OrderStatus;
  new_status: OrderStatus;
  changed_by: string;
  change_reason?: string;
  metadata?: Record<string, unknown>;
  changed_at: string;
}

export interface PaymentStatusHistory {
  id: string;
  payment_id: string;
  old_status?: PaymentStatus;
  new_status: PaymentStatus;
  changed_by: string;
  change_reason?: string;
  provider?: string;
  provider_reference?: string;
  metadata?: Record<string, unknown>;
  changed_at: string;
}

// =============================================================================
// Invoice Types
// =============================================================================

export interface InvoiceItem {
  name: string;
  sku?: string;
  description?: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  tax_rate: number;
  tax_amount: number;
}

export interface Invoice {
  id: string;
  order_id: string;
  invoice_number?: string;
  type: InvoiceType;
  status: InvoiceStatus;
  original_invoice_id?: string;
  customer_snapshot: Record<string, unknown>;
  invoice_items: InvoiceItem[];
  subtotal: number;
  tax_total: number;
  shipping_total: number;
  discount_total: number;
  grand_total: number;
  currency: string;
  issued_at?: string;
  paid_at?: string;
  pdf_path?: string;
  metadata?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export type InvoiceType = 'standard' | 'credit_note';

export type InvoiceStatus = 'draft' | 'issued' | 'paid' | 'cancelled' | 'void';

// =============================================================================
// User & Auth Types
// =============================================================================

export interface User {
  role: 'platform_admin' | 'tenant_admin';
  tenant_id: string | null;
  is_platform_admin: boolean;
  api_key_id: string;
  api_key_name: string;
}

// =============================================================================
// Product Types
// =============================================================================

export type ProductStatus = 'draft' | 'active' | 'archived';
export type ProductType = 'one_time' | 'subscription';
export type BillingInterval = 'month' | 'year';
export type ResourceType = 'course' | 'membership' | 'bundle' | 'service' | 'feature' | 'app_access';

/**
 * Standard App Entitlement Resource IDs
 * These map to the app entitlements used in the MOJO platform navigation
 */
export const APP_ENTITLEMENT_OPTIONS = [
  { id: 'app:pos', label: 'POS', description: 'Kassensystem und Verkauf', navEntitlement: 'pos:access' },
  { id: 'app:payments', label: 'Payments', description: 'Zahlungen und Abonnements', navEntitlement: 'payments:admin' },
  { id: 'app:kontakte', label: 'Kontakte', description: 'Kundenverwaltung (CRM)', navEntitlement: 'kontakte:admin' },
  { id: 'app:checkin', label: 'Check-in', description: 'Teilnehmer-Check-in', navEntitlement: 'checkin:access' },
  { id: 'app:connect', label: 'Connect', description: 'Automationen und Workflows', navEntitlement: 'connect:admin' },
  { id: 'app:mailer', label: 'Mailer', description: 'E-Mail Marketing', navEntitlement: 'mailer:admin' },
  { id: 'app:design', label: 'Design', description: 'Design System Dokumentation', navEntitlement: 'platform:developer' },
] as const;

export interface Product {
  id: string;
  tenant_id: string | null;
  name: string;
  description: string | null;
  sku: string | null;
  stripe_product_id: string | null;
  stripe_price_id: string | null;
  product_type: ProductType;
  billing_interval: BillingInterval | null;
  price: number;
  currency: string;
  status: ProductStatus;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  entitlements?: ProductEntitlement[];
}

export interface ProductEntitlement {
  id: string;
  product_id: string;
  resource_type: ResourceType;
  resource_id: string;
  duration_days: number | null;
  quantity: number;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

// =============================================================================
// Entitlement Types
// =============================================================================

export type EntitlementStatus = 'active' | 'expired' | 'revoked';
export type EntitlementSource = 'order' | 'manual' | 'comp';

export interface Entitlement {
  id: string;
  tenant_id: string;
  user_id: string;
  order_id: string | null;
  resource_type: ResourceType;
  resource_id: string;
  status: EntitlementStatus;
  starts_at: string;
  ends_at: string | null;
  source: EntitlementSource;
  source_ref: string | null;
  quantity: number;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface EntitlementCheckResult {
  allowed: boolean;
  status: EntitlementStatus | null;
  reason: string;
  entitlement?: Entitlement;
}

// =============================================================================
// Customer Types
// =============================================================================

export interface Customer {
  id: string;
  tenant_id?: string;
  email: string;
  name?: string;
  first_name?: string;
  last_name?: string;
  phone?: string;
  company?: string;
  company_tax_id?: string;
  vat_number?: string;
  address_line1?: string;
  address_line2?: string;
  city?: string;
  postal_code?: string;
  country?: string;
  metadata?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

// =============================================================================
// Navigation Types (from navigation.ts)
// =============================================================================
export type TenantType = 'personal' | 'organization' | 'platform';

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  type: TenantType;
  role?: string;
  imageUrl?: string;
}

export interface MojoUser {
  id: string;
  name: string;
  email: string;
  imageUrl?: string;
}// Onboarding Types
export interface OnboardingStep {
  id: string;
  title: string;
  description: string;
  action?: string;
  route?: string;
  reward?: 'confetti' | 'badge' | 'points';
  optional?: boolean;
}

export interface TourStep {
  element: string;
  popover: {
    title: string;
    description: string;
    side?: 'top' | 'bottom' | 'left' | 'right';
  };
}

export interface Tour {
  id: string;
  name: string;
  steps: TourStep[];
}

// =============================================================================
// Help/Diagnosis Types (from help.ts)
// =============================================================================

export type DiagnosisStatus = 'success' | 'warning' | 'error' | 'info';

export interface DiagnosisFinding {
  type: 'info' | 'warning' | 'error' | 'success';
  message: string;
  details?: string;
}

export type SuggestedActionType = 'navigate' | 'external' | 'action';

export interface SuggestedAction {
  action: SuggestedActionType;
  label: string;
  target?: string;
  data?: Record<string, unknown>;
}export interface DiagnosisResult {
  question: string;
  status: DiagnosisStatus;
  findings: DiagnosisFinding[];
  suggestedActions: SuggestedAction[];
}