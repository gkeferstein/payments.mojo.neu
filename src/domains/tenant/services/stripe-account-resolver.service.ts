/**
 * Stripe Account Resolver Service
 * 
 * Determines which Stripe account to use based on tenant context:
 * - Platform Admin in Platform View → Parent Stripe Account (no Connect, no fees)
 * - Normal Tenant → Stripe Connect Account (with platform fees)
 * 
 * This allows the Platform Owner to use payments.mojo for their own products
 * without paying fees to themselves.
 */

import Stripe from 'stripe';
import { Tenant } from '../models';
import { ConfigService } from '../../../infrastructure/config/config.service';
import { BusinessLogicError, ErrorCode, getUserMessage } from '../../../infrastructure/errors';
import { logger } from '../../../infrastructure/logging/logger';

export interface StripeAccountConfig {
  /** Whether to use parent account (Platform Tenant) */
  useParentAccount: boolean;
  /** Stripe Connect Account ID (if using Connect) */
  connectAccountId?: string;
  /** Configured Stripe instance */
  stripeInstance: Stripe;
  /** Whether platform fees should be applied */
  applyPlatformFee: boolean;
}

export class StripeAccountResolver {
  /**
   * Determine which Stripe account to use for a tenant
   * 
   * @param tenant - The tenant to get account config for
   * @param isPlatformAdmin - Whether the user is a platform admin
   * @param isPlatformView - Whether user is in platform admin view (switched to platform context)
   * @returns Stripe account configuration
   */
  static getStripeAccountConfig(
    tenant: Tenant | null,
    isPlatformAdmin: boolean,
    isPlatformView: boolean
  ): StripeAccountConfig {
    const stripeApiKey = ConfigService.getStripeApiKey();
    if (!stripeApiKey) {
      throw new BusinessLogicError(
        ErrorCode.STRIPE_SECRET_KEY_NOT_SET,
        'STRIPE_SECRET_KEY environment variable is not set',
        getUserMessage(ErrorCode.STRIPE_SECRET_KEY_NOT_SET)
      );
    }

    const stripeInstance = new Stripe(stripeApiKey, {
      apiVersion: '2025-02-24.acacia',
    });

    // Platform Admin in Platform View → Use Parent Account
    if (isPlatformAdmin && isPlatformView) {
      logger.debug('Using Parent Stripe Account for Platform Admin', {
        tenantId: tenant?.id,
        isPlatformView,
      });

      return {
        useParentAccount: true,
        stripeInstance,
        applyPlatformFee: false, // No fees for platform owner
      };
    }

    // Normal Tenant → Must have Stripe Connect Account
    if (!tenant) {
      throw new BusinessLogicError(
        ErrorCode.TENANT_NOT_FOUND,
        'Tenant is required for Stripe operations',
        getUserMessage(ErrorCode.TENANT_NOT_FOUND)
      );
    }

    if (!tenant.stripe_connected_account_id) {
      throw new BusinessLogicError(
        ErrorCode.STRIPE_ACCOUNT_NOT_CONNECTED,
        `Tenant ${tenant.id} must have Stripe Connect account connected`,
        getUserMessage(ErrorCode.STRIPE_ACCOUNT_NOT_CONNECTED)
      );
    }

    logger.debug('Using Stripe Connect Account', {
      tenantId: tenant.id,
      connectAccountId: tenant.stripe_connected_account_id,
    });

    return {
      useParentAccount: false,
      connectAccountId: tenant.stripe_connected_account_id,
      stripeInstance,
      applyPlatformFee: true, // Apply platform fees for normal tenants
    };
  }

  /**
   * Check if a tenant should use parent account
   * 
   * ⚠️ NOTE: tenant parameter is reserved for future use (e.g., tenant-specific settings)
   */
  static shouldUseParentAccount(
    _tenant: Tenant | null, // ✅ Prefix mit _ wenn intentional unused (reserved for future use)
    isPlatformAdmin: boolean,
    isPlatformView: boolean
  ): boolean {
    return isPlatformAdmin && isPlatformView;
  }

  /**
   * Get platform fee percentage (0% for platform tenant, configured % for normal tenants)
   */
  static getPlatformFeePercent(
    tenant: Tenant | null,
    isPlatformAdmin: boolean,
    isPlatformView: boolean
  ): number {
    if (this.shouldUseParentAccount(tenant, isPlatformAdmin, isPlatformView)) {
      return 0; // No fees for platform owner
    }
    return tenant?.platform_fee_percent || 3.9; // Default 3.9% + 0.50€ minimum for normal tenants
  }
}

