/**
 * Tenant Domain Models
 * KISS: Alle Tenant-bezogenen Types in einer Datei
 */

// ============================================================================
// ENUMS
// ============================================================================

export enum TenantStatus {
  PENDING = 'pending',
  ONBOARDING = 'onboarding',
  ACTIVE = 'active',
  RESTRICTED = 'restricted',
}

// ============================================================================
// STATUS HELPERS
// ============================================================================

export function canConnectChannels(status: TenantStatus): boolean {
  return status !== TenantStatus.RESTRICTED;
}

export function canReceivePayments(status: TenantStatus): boolean {
  return status === TenantStatus.ACTIVE;
}

export function needsOnboarding(status: TenantStatus): boolean {
  return status === TenantStatus.PENDING || status === TenantStatus.ONBOARDING;
}

// ============================================================================
// TENANT INTERFACES
// ============================================================================

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  clerk_org_id?: string | null;
  is_personal: boolean;
  stripe_connected_account_id?: string;
  platform_fee_percent: number;
  status: TenantStatus;
  metadata?: Record<string, any>;
  created_at: Date;
  updated_at: Date;

  // Company information for invoices
  company_name?: string;
  company_legal_form?: string;
  company_address_line1?: string;
  company_address_line2?: string;
  company_city?: string;
  company_postal_code?: string;
  company_country?: string;
  company_vat_number?: string;
  company_tax_id?: string;
  company_email?: string;
  company_phone?: string;
  company_website?: string;
  company_bank_name?: string;
  company_iban?: string;
  company_bic?: string;
  company_register_court?: string;
  company_register_number?: string;
  company_managing_director?: string;
}

export interface CreateTenantInput {
  name: string;
  slug?: string;
  clerk_org_id?: string;
  is_personal?: boolean;
  platform_fee_percent?: number;
  metadata?: Record<string, any>;
}

export interface UpdateTenantInput {
  name?: string;
  slug?: string;
  clerk_org_id?: string;
  is_personal?: boolean;
  stripe_connected_account_id?: string;
  platform_fee_percent?: number;
  status?: TenantStatus;
  metadata?: Record<string, any>;
  company_name?: string;
  company_legal_form?: string;
  company_address_line1?: string;
  company_address_line2?: string;
  company_city?: string;
  company_postal_code?: string;
  company_country?: string;
  company_vat_number?: string;
  company_tax_id?: string;
  company_email?: string;
  company_phone?: string;
  company_website?: string;
  company_bank_name?: string;
  company_iban?: string;
  company_bic?: string;
  company_register_court?: string;
  company_register_number?: string;
  company_managing_director?: string;
}

// ============================================================================
// ONBOARDING & BALANCE
// ============================================================================

export interface TenantOnboardingStatus {
  charges_enabled: boolean;
  payouts_enabled: boolean;
  details_submitted: boolean;
  currently_due?: string[];
  eventually_due?: string[];
}

export interface BalanceAmount {
  amount: number;
  currency: string;
}

export interface AccountBalance {
  available: BalanceAmount[];
  pending: BalanceAmount[];
}

export interface UpcomingPayout {
  id: string;
  amount: number;
  currency: string;
  arrival_date: Date;
  status: string;
}

export interface TenantBalanceResponse {
  balance: AccountBalance;
  upcoming_payouts: UpcomingPayout[];
}
