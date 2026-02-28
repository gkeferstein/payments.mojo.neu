/**
 * Invoice Domain Models
 * KISS: Alle Invoice-bezogenen Types in einer Datei
 */

// ============================================================================
// ENUMS
// ============================================================================

export enum InvoiceStatus {
  DRAFT = 'draft',
  ISSUED = 'issued',
  PAID = 'paid',
  CANCELLED = 'cancelled',
  VOID = 'void',
}

export enum InvoiceType {
  STANDARD = 'standard',
  CREDIT_NOTE = 'credit_note',
}

export enum InvoiceTemplateType {
  STANDARD = 'standard',
  CREDIT_NOTE = 'credit_note',
}

export enum ChartOfAccounts {
  SKR03 = 'SKR03',
  SKR04 = 'SKR04',
}

// ============================================================================
// STATUS TRANSITIONS
// ============================================================================

export const INVOICE_STATUS_TRANSITIONS: Record<InvoiceStatus, InvoiceStatus[]> = {
  [InvoiceStatus.DRAFT]: [InvoiceStatus.ISSUED, InvoiceStatus.VOID],
  [InvoiceStatus.ISSUED]: [InvoiceStatus.PAID, InvoiceStatus.CANCELLED],
  [InvoiceStatus.PAID]: [InvoiceStatus.CANCELLED],
  [InvoiceStatus.CANCELLED]: [],
  [InvoiceStatus.VOID]: [],
};

export function isValidInvoiceStatusTransition(from: InvoiceStatus, to: InvoiceStatus): boolean {
  return INVOICE_STATUS_TRANSITIONS[from]?.includes(to) ?? false;
}

// ============================================================================
// INVOICE INTERFACES
// ============================================================================

export interface InvoiceCustomerSnapshot {
  id?: string;
  name?: string;
  first_name?: string;
  last_name?: string;
  company?: string;
  email?: string;
  phone?: string;
  address_line1?: string;
  address_line2?: string;
  city?: string;
  postal_code?: string;
  state?: string;
  country?: string;
  vat_number?: string;
  company_tax_id?: string;
  metadata?: Record<string, any>;
}

export interface InvoiceItem {
  name: string;
  sku?: string;
  description?: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  tax_rate: number;
  tax_amount: number;
  metadata?: Record<string, any>;
}

export interface Invoice {
  id: string;
  tenant_id?: string;
  order_id: string;
  invoice_number?: string;
  type: InvoiceType;
  status: InvoiceStatus;
  original_invoice_id?: string;
  customer_snapshot: InvoiceCustomerSnapshot;
  invoice_items: InvoiceItem[];
  subtotal: number;
  tax_total: number;
  shipping_total: number;
  discount_total: number;
  grand_total: number;
  currency: string;
  issued_at?: Date;
  paid_at?: Date;
  created_at: Date;
  updated_at: Date;
  pdf_path?: string;
  metadata: Record<string, any>;
}

export interface CreateInvoiceInput {
  tenant_id?: string;
  order_id: string;
  type?: InvoiceType;
  original_invoice_id?: string;
  customer_snapshot: InvoiceCustomerSnapshot;
  invoice_items: InvoiceItem[];
  subtotal: number;
  tax_total: number;
  shipping_total: number;
  discount_total: number;
  grand_total: number;
  currency?: string;
  metadata?: Record<string, any>;
}

export interface UpdateInvoiceInput {
  status?: InvoiceStatus;
  invoice_number?: string;
  issued_at?: Date;
  paid_at?: Date;
  pdf_path?: string;
  metadata?: Record<string, any>;
}

export interface InvoiceFilters {
  status?: InvoiceStatus;
  type?: InvoiceType;
  order_id?: string;
  tenant_id?: string;
  from_date?: Date;
  to_date?: Date;
  limit?: number;
  offset?: number;
}

// ============================================================================
// STATUS HISTORY
// ============================================================================

export interface InvoiceStatusHistory {
  id: string;
  invoice_id: string;
  old_status?: string;
  new_status: string;
  changed_by?: string;
  change_reason?: string;
  metadata: Record<string, any>;
  changed_at: Date;
}

export interface CreateInvoiceStatusHistoryInput {
  invoice_id: string;
  old_status?: string;
  new_status: string;
  changed_by?: string;
  change_reason?: string;
  metadata?: Record<string, any>;
}

// ============================================================================
// INVOICE TEMPLATES
// ============================================================================

export interface InvoiceTemplate {
  id: string;
  name: string;
  description?: string;
  html_content: string;
  is_default: boolean;
  type: InvoiceTemplateType;
  metadata: Record<string, any>;
  created_at: Date;
  updated_at: Date;
}

export interface CreateInvoiceTemplateInput {
  name: string;
  description?: string;
  html_content: string;
  is_default?: boolean;
  type?: InvoiceTemplateType;
  metadata?: Record<string, any>;
}

export interface UpdateInvoiceTemplateInput {
  name?: string;
  description?: string;
  html_content?: string;
  is_default?: boolean;
  type?: InvoiceTemplateType;
  metadata?: Record<string, any>;
}

// ============================================================================
// INVOICE NUMBER CONFIG
// ============================================================================

export interface InvoiceNumberConfig {
  tenant_id: string;
  prefix: string;
  format: string;
  number_padding: number;
  current_year: number;
  current_number: number;
  created_at: Date;
  updated_at: Date;
}

export interface CreateInvoiceNumberConfigInput {
  tenant_id: string;
  prefix?: string;
  format?: string;
  number_padding?: number;
}

export interface UpdateInvoiceNumberConfigInput {
  prefix?: string;
  format?: string;
  number_padding?: number;
}

// ============================================================================
// DATEV CONFIG
// ============================================================================

export const DATEV_TAX_KEY_MAPPING: Record<number, string> = {
  0: '0',   // steuerfrei
  7: '2',   // Umsatzsteuer 7%
  19: '1',  // Umsatzsteuer 19%
};

export interface DatevConfig {
  tenant_id: string;
  chart_of_accounts: ChartOfAccounts;
  revenue_account_19: string;
  revenue_account_7: string;
  revenue_account_0: string;
  tax_account_19: string;
  tax_account_7: string;
  bank_account?: string | null;
  enabled: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface CreateDatevConfigInput {
  chart_of_accounts?: ChartOfAccounts;
  revenue_account_19?: string;
  revenue_account_7?: string;
  revenue_account_0?: string;
  tax_account_19?: string;
  tax_account_7?: string;
  bank_account?: string | null;
  enabled?: boolean;
}

export interface UpdateDatevConfigInput {
  chart_of_accounts?: ChartOfAccounts;
  revenue_account_19?: string;
  revenue_account_7?: string;
  revenue_account_0?: string;
  tax_account_19?: string;
  tax_account_7?: string;
  bank_account?: string | null;
  enabled?: boolean;
}

export function mapTaxRateToDatevTaxKey(taxRate: number): string {
  const normalizedRate = taxRate > 1 ? Math.round(taxRate) : Math.round(taxRate * 100);
  return DATEV_TAX_KEY_MAPPING[normalizedRate] || '0';
}
