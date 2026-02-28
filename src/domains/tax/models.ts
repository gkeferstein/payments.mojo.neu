/**
 * Tax Domain Models
 * KISS: Alle Tax-bezogenen Types in einer Datei
 */

// ============================================================================
// TYPES
// ============================================================================

export type BusinessType = 'freiberufler' | 'gewerbe' | 'gbr' | 'gmbh' | 'ug';
export type ExpensesMode = 'percentage' | 'fixed_monthly' | 'fixed_yearly';

// ============================================================================
// INTERFACES
// ============================================================================

export interface TaxSettings {
  id: string;
  tenant_id: string;
  business_type: BusinessType;
  is_heilberuf: boolean;
  bundesland?: string;
  expenses_mode: ExpensesMode;
  expenses_percent?: number;
  expenses_monthly?: number;
  expenses_yearly?: number;
  auto_reserve_enabled: boolean;
  reserve_percent?: number;
  current_reserve_balance: number;
  first_tax_return_date?: Date;
  last_vorauszahlung_date?: Date;
  metadata?: Record<string, any>;
  created_at: Date;
  updated_at: Date;
}

export interface CreateTaxSettingsInput {
  tenant_id: string;
  business_type?: BusinessType;
  is_heilberuf?: boolean;
  bundesland?: string;
  expenses_mode?: ExpensesMode;
  expenses_percent?: number;
  expenses_monthly?: number;
  expenses_yearly?: number;
  auto_reserve_enabled?: boolean;
  reserve_percent?: number;
  current_reserve_balance?: number;
  first_tax_return_date?: Date;
  last_vorauszahlung_date?: Date;
  metadata?: Record<string, any>;
}

export interface UpdateTaxSettingsInput {
  business_type?: BusinessType;
  is_heilberuf?: boolean;
  bundesland?: string;
  expenses_mode?: ExpensesMode;
  expenses_percent?: number;
  expenses_monthly?: number;
  expenses_yearly?: number;
  auto_reserve_enabled?: boolean;
  reserve_percent?: number;
  current_reserve_balance?: number;
  first_tax_return_date?: Date;
  last_vorauszahlung_date?: Date;
  metadata?: Record<string, any>;
}
