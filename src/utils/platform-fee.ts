/**
 * Platform Fee Utilities
 * Calculates platform fees for Stripe Connect payments
 *
 * The platform fee is a percentage of each payment that goes to the platform
 * as revenue. The remaining amount is transferred to the tenant's connected account.
 */

import { Tenant, TenantStatus, canReceivePayments } from '../domains/tenant/models';
import { logger } from '../infrastructure/logging/logger';

/**
 * Platform Fee Configuration (3.9% + 0.50€ Fixed Fee)
 * 
 * This flat fee model includes Stripe processing costs.
 * The platform absorbs Stripe fees and charges a single transparent rate.
 * 
 * Pricing Model:
 * - 3.9% of transaction amount
 * - Fixed fee: 0.50€ per transaction (added to percentage)
 * - No hidden fees, all-inclusive for tenants
 */

/**
 * Default platform fee percentage (3.9% flat)
 * This covers: Stripe processing (~1.4-2.9%) + Platform margin (~1.0-2.5%)
 */
const DEFAULT_PLATFORM_FEE_PERCENT = 3.9;

/**
 * Fixed platform fee in cents (added to percentage fee)
 * Each transaction incurs a fixed 0.50€ fee in addition to the percentage
 */
const FIXED_PLATFORM_FEE_CENTS = 50; // 0.50 EUR fixed fee per transaction

/**
 * Calculate platform fee for a payment amount
 *
 * @param amount - Payment amount in main currency (e.g., EUR)
 * @param tenant - Tenant with platform_fee_percent configuration
 * @returns Platform fee in cents (for Stripe API)
 */
export function calculatePlatformFee(
  amount: number,
  tenant: Pick<Tenant, 'id' | 'platform_fee_percent'>
): number {
  const feePercent = tenant.platform_fee_percent ?? DEFAULT_PLATFORM_FEE_PERCENT;

  // Calculate percentage fee in main currency
  const percentageFeeAmount = amount * (feePercent / 100);

  // Convert to cents and round up
  const percentageFeeCents = Math.ceil(percentageFeeAmount * 100);

  // Add fixed fee: 3.9% + 0.50€ per transaction
  const finalFeeCents = percentageFeeCents + FIXED_PLATFORM_FEE_CENTS;

  logger.debug('Platform fee calculated', {
    tenantId: tenant.id,
    amount,
    feePercent,
    percentageFeeAmount,
    percentageFeeCents,
    fixedFeeCents: FIXED_PLATFORM_FEE_CENTS,
    finalFeeCents,
  });

  return finalFeeCents;
}

/**
 * Calculate platform fee with detailed breakdown
 *
 * @param amount - Payment amount in main currency (e.g., EUR)
 * @param tenant - Tenant with platform_fee_percent configuration
 * @returns Detailed fee breakdown
 */
export function calculatePlatformFeeDetailed(
  amount: number,
  tenant: Pick<Tenant, 'id' | 'platform_fee_percent'>
): {
  amount_cents: number;
  platform_fee_cents: number;
  net_to_tenant_cents: number;
  platform_fee_percent: number;
} {
  const amountCents = Math.round(amount * 100);
  const platformFeeCents = calculatePlatformFee(amount, tenant);
  const netToTenantCents = amountCents - platformFeeCents;

  return {
    amount_cents: amountCents,
    platform_fee_cents: platformFeeCents,
    net_to_tenant_cents: netToTenantCents,
    platform_fee_percent: tenant.platform_fee_percent ?? DEFAULT_PLATFORM_FEE_PERCENT,
  };
}

/**
 * Validate that tenant can accept Connect payments
 * Checks if tenant has a connected Stripe account and is in ACTIVE status
 *
 * Requirements:
 * 1. Tenant must have a Stripe Connected Account ID
 * 2. Tenant must be in ACTIVE status (Stripe onboarding completed)
 *
 * @param tenant - Tenant to validate
 * @returns Validation result with error message if invalid
 */
export function validateTenantForConnect(
  tenant: Pick<Tenant, 'id' | 'name' | 'stripe_connected_account_id' | 'status'>
): { valid: boolean; error?: string; errorCode?: string } {
  // Check for Stripe Connect account
  if (!tenant.stripe_connected_account_id) {
    return {
      valid: false,
      error: `Tenant "${tenant.name}" has no Stripe Connect account. Please complete onboarding first.`,
      errorCode: 'STRIPE_ACCOUNT_NOT_CONNECTED',
    };
  }

  // Check tenant status allows payments
  if (!canReceivePayments(tenant.status)) {
    if (tenant.status === TenantStatus.RESTRICTED) {
      return {
        valid: false,
        error: `Tenant "${tenant.name}" is restricted and cannot accept payments.`,
        errorCode: 'TENANT_RESTRICTED',
      };
    }

    if (tenant.status === TenantStatus.PENDING) {
      return {
        valid: false,
        error: `Tenant "${tenant.name}" has not completed setup. Please connect a channel and complete Stripe onboarding.`,
        errorCode: 'TENANT_PENDING',
      };
    }

    if (tenant.status === TenantStatus.ONBOARDING) {
      return {
        valid: false,
        error: `Tenant "${tenant.name}" is still onboarding. Please complete Stripe verification to receive payments.`,
        errorCode: 'TENANT_ONBOARDING',
      };
    }

    return {
      valid: false,
      error: `Tenant "${tenant.name}" is not active and cannot accept payments.`,
      errorCode: 'TENANT_NOT_ACTIVE',
    };
  }

  return { valid: true };
}

