/**
 * Stripe Connect Service
 * Handles Stripe Connect operations for tenant onboarding and management
 * - Express Account creation
 * - Account Link generation
 * - Account status checking
 */

import Stripe from 'stripe';
import { tenantService } from './tenant.service';
import { logger } from '../../../infrastructure/logging/logger';
import {
  NotFoundError,
  ConfigurationError,
  BusinessLogicError,
  ErrorCode,
  getUserMessage,
} from '../../../infrastructure/errors';
import { ConfigService } from '../../../infrastructure/config/config.service';
import { retry } from '../../../utils/retry';
import { TenantStatus, TenantOnboardingStatus } from '../models';
import { accountsWebhookService } from '../../../infrastructure/webhooks/accounts-webhook.service';
import { customerClerkMappingRepository } from '../../customer/repositories/customer-clerk-mapping.repository';

/**
 * Prefill data for Stripe Account creation
 * Diese Daten werden an Stripe weitergegeben, damit der User sie nicht erneut eingeben muss
 */
export interface StripePrefillData {
  firstName?: string;
  lastName?: string;
  email?: string;
  businessName?: string;
}

export class StripeConnectService {
  private stripe: Stripe;

  constructor() {
    const stripeApiKey = ConfigService.getStripeApiKey();
    if (!stripeApiKey) {
      throw new ConfigurationError(
        ErrorCode.STRIPE_SECRET_KEY_NOT_SET,
        'STRIPE_SECRET_KEY environment variable is not set',
        getUserMessage(ErrorCode.STRIPE_SECRET_KEY_NOT_SET)
      );
    }
    this.stripe = new Stripe(stripeApiKey, {
      apiVersion: '2025-02-24.acacia',
    });
  }

  /**
   * Validate Stripe Account exists and is valid
   * Throws error if account doesn't exist or is invalid
   * Uses retry logic for network resilience
   */
  private async validateStripeAccount(stripeAccountId: string): Promise<void> {
    try {
      const account = await retry(() => this.stripe.accounts.retrieve(stripeAccountId), {
        maxAttempts: 3,
        initialDelayMs: 1000,
        retryableErrors: ['ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'ECONNREFUSED'],
      });

      if (!account || account.id !== stripeAccountId) {
        throw new NotFoundError(
          ErrorCode.TENANT_STRIPE_ACCOUNT_NOT_FOUND,
          `Stripe Account ${stripeAccountId} not found or invalid`,
          getUserMessage(ErrorCode.TENANT_STRIPE_ACCOUNT_NOT_FOUND),
          { stripeAccountId }
        );
      }
    } catch (error: any) {
      if (error instanceof NotFoundError) {
        throw error;
      }
      logger.error('Failed to validate Stripe Account', {
        stripeAccountId,
        error: error.message,
      });
      throw new NotFoundError(
        ErrorCode.TENANT_STRIPE_ACCOUNT_NOT_FOUND,
        `Stripe Account ${stripeAccountId} validation failed: ${error.message}`,
        getUserMessage(ErrorCode.TENANT_STRIPE_ACCOUNT_NOT_FOUND),
        { stripeAccountId, error: error.message }
      );
    }
  }

  /**
   * Create Stripe Express Account for tenant
   * Creates a new Express Account and links it to the tenant
   * Validates that the account doesn't already belong to another tenant
   * 
   * @param tenantId - The tenant ID
   * @param prefillData - Optional data to prefill in Stripe (firstName, lastName, email, businessName)
   */
  async createExpressAccount(tenantId: string, prefillData?: StripePrefillData): Promise<string> {
    const tenant = await tenantService.getTenantById(tenantId);
    if (!tenant) {
      throw new NotFoundError(
        ErrorCode.TENANT_NOT_FOUND,
        `Tenant ${tenantId} not found`,
        getUserMessage(ErrorCode.TENANT_NOT_FOUND),
        { tenantId }
      );
    }

    if (tenant.stripe_connected_account_id) {
      // Account already exists - validate it still exists in Stripe
      try {
        await this.validateStripeAccount(tenant.stripe_connected_account_id);
        return tenant.stripe_connected_account_id;
      } catch (error: any) {
        // Account doesn't exist in Stripe anymore, clear it and create new one
        logger.warn('Stripe Account ID exists in DB but not in Stripe, clearing and creating new', {
          tenantId,
          stripeAccountId: tenant.stripe_connected_account_id,
        });
        await tenantService.updateTenant(tenantId, {
          stripe_connected_account_id: undefined,
        });
      }
    }

    try {
      // Use tenant's company country if configured, otherwise fall back to config default
      // This ensures German tenants get DE accounts, Austrian tenants get AT accounts, etc.
      const accountCountry = tenant.company_country || ConfigService.getStripeConnectDefaultCountry();

      // Determine email: prefill > tenant company email > tenant metadata email
      const accountEmail = prefillData?.email || tenant.company_email || tenant.metadata?.email;
      
      // Determine business name: prefill > tenant company name > tenant name
      const businessName = prefillData?.businessName || tenant.company_name || tenant.name;

      // Build individual data if we have first/last name
      const individualData = (prefillData?.firstName || prefillData?.lastName) ? {
        first_name: prefillData?.firstName,
        last_name: prefillData?.lastName,
        email: accountEmail,
      } : undefined;

      logger.info('Creating Stripe Express Account with prefill data', {
        tenantId,
        hasFirstName: !!prefillData?.firstName,
        hasLastName: !!prefillData?.lastName,
        hasEmail: !!accountEmail,
        hasBusinessName: !!businessName,
      });

      // Create Express Account with retry logic
      const account = await retry(
        () =>
          this.stripe.accounts.create({
            type: 'express',
            country: accountCountry,
            email: accountEmail,
            capabilities: {
              card_payments: { requested: true },
              transfers: { requested: true },
            },
            business_profile: {
              // Pre-fill business info if available
              name: businessName,
              url: tenant.company_website,
            },
            // Prefill individual data (name, email) if available
            ...(individualData && { individual: individualData }),
            metadata: {
              tenant_id: tenantId,
              tenant_name: tenant.name,
              platform: 'payments.mojo',
            },
          }),
        {
          maxAttempts: 3,
          initialDelayMs: 1000,
          retryableErrors: ['ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'ECONNREFUSED'],
        }
      );

      // Validate account ID is not already used by another tenant (race condition protection)
      const existingTenant = await tenantService.getTenantByStripeAccountId(account.id);
      if (existingTenant && existingTenant.id !== tenantId) {
        // Account was created but already belongs to another tenant (shouldn't happen due to Stripe uniqueness)
        logger.error('Stripe Account ID collision detected', {
          tenantId,
          stripeAccountId: account.id,
          existingTenantId: existingTenant.id,
        });
        throw new BusinessLogicError(
          ErrorCode.TENANT_ONBOARDING_FAILED,
          'Stripe Account ID collision detected',
          getUserMessage(ErrorCode.TENANT_ONBOARDING_FAILED),
          { tenantId, stripeAccountId: account.id }
        );
      }

      // Update tenant with Stripe account ID
      await tenantService.updateTenant(tenantId, {
        stripe_connected_account_id: account.id,
      });

      // Transition tenant to ONBOARDING if still PENDING
      // (Stripe account created but not yet verified)
      await tenantService.transitionToOnboarding(
        tenantId,
        undefined,
        'system'
      );

      logger.info('Stripe Express Account created', {
        tenantId,
        stripeAccountId: account.id,
        country: accountCountry,
      });

      return account.id;
    } catch (error: any) {
      // If it's already a BusinessLogicError or NotFoundError, re-throw
      if (error instanceof BusinessLogicError || error instanceof NotFoundError) {
        throw error;
      }

      logger.error('Failed to create Stripe Express Account', {
        tenantId,
        error: error.message,
        stack: error.stack,
      });
      throw new BusinessLogicError(
        ErrorCode.TENANT_ONBOARDING_FAILED,
        `Failed to create Stripe Express Account: ${error.message}`,
        getUserMessage(ErrorCode.TENANT_ONBOARDING_FAILED),
        { tenantId, error: error.message }
      );
    }
  }

  /**
   * Create Account Link for onboarding
   * Generates a link that redirects the tenant to Stripe's hosted onboarding
   */
  async createAccountLink(
    tenantId: string,
    returnUrl: string,
    refreshUrl: string
  ): Promise<string> {
    const tenant = await tenantService.getTenantById(tenantId);
    if (!tenant) {
      throw new NotFoundError(
        ErrorCode.TENANT_NOT_FOUND,
        `Tenant ${tenantId} not found`,
        getUserMessage(ErrorCode.TENANT_NOT_FOUND),
        { tenantId }
      );
    }

    if (!tenant.stripe_connected_account_id) {
      // Create account first if it doesn't exist
      await this.createExpressAccount(tenantId);
      // Reload tenant to get updated account ID
      const updatedTenant = await tenantService.getTenantById(tenantId);
      if (!updatedTenant?.stripe_connected_account_id) {
        throw new BusinessLogicError(
          ErrorCode.TENANT_ONBOARDING_FAILED,
          'Failed to create Stripe account',
          getUserMessage(ErrorCode.TENANT_ONBOARDING_FAILED),
          { tenantId }
        );
      }
      // Update tenant reference for subsequent code
      tenant.stripe_connected_account_id = updatedTenant.stripe_connected_account_id;
    }

    // Validate Stripe account exists before creating link
    await this.validateStripeAccount(tenant.stripe_connected_account_id!);

    try {
      const accountLink = await retry(
        () =>
          this.stripe.accountLinks.create({
            account: tenant.stripe_connected_account_id!,
            refresh_url: refreshUrl,
            return_url: returnUrl,
            type: 'account_onboarding',
          }),
        {
          maxAttempts: 3,
          initialDelayMs: 1000,
          retryableErrors: ['ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'ECONNREFUSED'],
        }
      );

      logger.info('Account Link created', {
        tenantId,
        stripeAccountId: tenant.stripe_connected_account_id,
        accountLinkUrl: accountLink.url || 'unknown',
      });

      return accountLink.url;
    } catch (error: any) {
      logger.error('Failed to create Account Link', {
        tenantId,
        error: error.message,
      });
      throw new BusinessLogicError(
        ErrorCode.TENANT_ONBOARDING_FAILED,
        `Failed to create Account Link: ${error.message}`,
        getUserMessage(ErrorCode.TENANT_ONBOARDING_FAILED),
        { tenantId, error: error.message }
      );
    }
  }

  /**
   * Get Account Status from Stripe
   * Checks if the account is ready to accept payments
   * Validates account exists before retrieving status
   */
  async getAccountStatus(stripeAccountId: string): Promise<TenantOnboardingStatus> {
    // Validate account exists first
    await this.validateStripeAccount(stripeAccountId);

    try {
      const account = await retry(() => this.stripe.accounts.retrieve(stripeAccountId), {
        maxAttempts: 3,
        initialDelayMs: 1000,
        retryableErrors: ['ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'ECONNREFUSED'],
      });

      return {
        charges_enabled: account.charges_enabled || false,
        payouts_enabled: account.payouts_enabled || false,
        details_submitted: account.details_submitted || false,
        currently_due: account.requirements?.currently_due || [],
        eventually_due: account.requirements?.eventually_due || [],
      };
    } catch (error: any) {
      logger.error('Failed to retrieve Stripe Account status', {
        stripeAccountId,
        error: error.message,
      });
      throw new NotFoundError(
        ErrorCode.TENANT_STRIPE_ACCOUNT_NOT_FOUND,
        `Stripe Account ${stripeAccountId} not found`,
        getUserMessage(ErrorCode.TENANT_STRIPE_ACCOUNT_NOT_FOUND),
        { stripeAccountId }
      );
    }
  }

  /**
   * Check and update tenant status based on Stripe account status
   * Called by webhook handler when account.updated event is received
   * Validates account belongs to tenant before updating status
   */
  async checkAndUpdateTenantStatus(stripeAccountId: string): Promise<void> {
    const tenant = await tenantService.getTenantByStripeAccountId(stripeAccountId);
    if (!tenant) {
      logger.warn('Tenant not found for Stripe account', {
        stripeAccountId,
      });
      return;
    }

    // Validate account exists in Stripe before checking status
    try {
      await this.validateStripeAccount(stripeAccountId);
    } catch (error: any) {
      logger.error('Stripe account validation failed during status update', {
        tenantId: tenant.id,
        stripeAccountId,
        error: error.message,
      });
      // If account doesn't exist, set tenant to restricted
      if (tenant.status !== TenantStatus.RESTRICTED) {
        await tenantService.updateTenantStatus(
          tenant.id,
          TenantStatus.RESTRICTED,
          undefined,
          'system',
          'Stripe account no longer exists or is invalid'
        );
      }
      return;
    }

    const accountStatus = await this.getAccountStatus(stripeAccountId);
    const oldStatus = tenant.status;
    const canReceivePayments = accountStatus.charges_enabled && accountStatus.payouts_enabled;

    // Update tenant status to active if charges and payouts are enabled
    // Note: updateTenantStatus already handles atomicity at repository level
    if (canReceivePayments) {
      if (tenant.status !== TenantStatus.ACTIVE) {
        await tenantService.updateTenantStatus(
          tenant.id,
          TenantStatus.ACTIVE,
          undefined,
          'system',
          'Stripe account fully onboarded (charges and payouts enabled)'
        );
        logger.info('Tenant status updated to active', {
          tenantId: tenant.id,
          stripeAccountId,
        });

        // Send webhook to accounts.mojo
        await this.notifyAccountsMojoStatusChange(tenant, oldStatus, TenantStatus.ACTIVE, canReceivePayments);
      }
    } else if (tenant.status === TenantStatus.ACTIVE) {
      // If account was active but now charges/payouts are disabled, set to restricted
      await tenantService.updateTenantStatus(
        tenant.id,
        TenantStatus.RESTRICTED,
        undefined,
        'system',
        'Stripe account charges or payouts disabled'
      );
      logger.warn('Tenant status updated to restricted', {
        tenantId: tenant.id,
        stripeAccountId,
        charges_enabled: accountStatus.charges_enabled,
        payouts_enabled: accountStatus.payouts_enabled,
      });

      // Send webhook to accounts.mojo
      await this.notifyAccountsMojoStatusChange(tenant, oldStatus, TenantStatus.RESTRICTED, canReceivePayments);
    } else if (tenant.status === TenantStatus.PENDING && accountStatus.details_submitted) {
      // Account is being onboarded
      await tenantService.updateTenantStatus(
        tenant.id,
        TenantStatus.ONBOARDING,
        undefined,
        'system',
        'Stripe account onboarding in progress'
      );
      
      // Send webhook to accounts.mojo
      await this.notifyAccountsMojoStatusChange(tenant, oldStatus, TenantStatus.ONBOARDING, canReceivePayments);
    }
  }

  /**
   * Notify accounts.mojo about Stripe Connect status change
   * Tries to find Clerk User ID via tenant's customers
   */
  private async notifyAccountsMojoStatusChange(
    tenant: any,
    oldStatus: string,
    newStatus: string,
    canReceivePayments: boolean
  ): Promise<void> {
    try {
      // Try to find a Clerk User ID associated with this tenant
      // First, try to find a customer for this tenant
      const { db } = await import('../../../infrastructure/database/connection');
      const customer = await db('customers')
        .where({ tenant_id: tenant.id })
        .first();

      let clerkUserId: string | null = null;
      if (customer) {
        clerkUserId = await customerClerkMappingRepository.findClerkUserIdByCustomerId(customer.id);
      }

      // Send webhook (non-blocking)
      accountsWebhookService
        .sendTenantStripeConnectStatusChanged(
          clerkUserId,
          tenant.id,
          oldStatus,
          newStatus,
          canReceivePayments
        )
        .catch((error) => {
          logger.warn('Failed to send Stripe Connect status webhook to accounts.mojo', {
            tenantId: tenant.id,
            error: error.message,
          });
        });
    } catch (error: any) {
      logger.warn('Error notifying accounts.mojo about status change', {
        tenantId: tenant.id,
        error: error.message,
      });
    }
  }

  /**
   * Get account balance for a Stripe Connect account
   */
  async getAccountBalance(stripeAccountId: string): Promise<any> {
    await this.validateStripeAccount(stripeAccountId);
    const balance = await retry(
      () => this.stripe.balance.retrieve({ stripeAccount: stripeAccountId }),
      {
        maxAttempts: 3,
        initialDelayMs: 1000,
      }
    );
    return balance;
  }

  /**
   * Create a Stripe Dashboard login link for a connected account
   * Allows tenants to access their Stripe Express Dashboard
   *
   * @param tenantId - Tenant ID
   * @returns Login link URL (valid for a short time)
   */
  async createDashboardLoginLink(tenantId: string): Promise<string> {
    const tenant = await tenantService.getTenantById(tenantId);
    if (!tenant) {
      throw new NotFoundError(
        ErrorCode.TENANT_NOT_FOUND,
        `Tenant ${tenantId} not found`,
        getUserMessage(ErrorCode.TENANT_NOT_FOUND),
        { tenantId }
      );
    }

    if (!tenant.stripe_connected_account_id) {
      throw new BusinessLogicError(
        ErrorCode.TENANT_ONBOARDING_FAILED,
        'Tenant has no Stripe Connect account',
        'Stripe Connect account not found. Please complete onboarding first.',
        { tenantId }
      );
    }

    await this.validateStripeAccount(tenant.stripe_connected_account_id);

    try {
      const loginLink = await retry(
        () => this.stripe.accounts.createLoginLink(tenant.stripe_connected_account_id!),
        {
          maxAttempts: 3,
          initialDelayMs: 1000,
          retryableErrors: ['ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'ECONNREFUSED'],
        }
      );

      logger.info('Stripe Dashboard login link created', {
        tenantId,
        stripeAccountId: tenant.stripe_connected_account_id,
      });

      return loginLink.url;
    } catch (error: any) {
      logger.error('Failed to create Stripe Dashboard login link', {
        tenantId,
        error: error.message,
      });
      throw new BusinessLogicError(
        ErrorCode.TENANT_ONBOARDING_FAILED,
        `Failed to create dashboard login link: ${error.message}`,
        'Could not generate Stripe Dashboard link. Please try again.',
        { tenantId, error: error.message }
      );
    }
  }

  /**
   * Get upcoming payouts for a Stripe Connect account
   */
  async getUpcomingPayouts(stripeAccountId: string): Promise<any> {
    await this.validateStripeAccount(stripeAccountId);
    const payouts = await retry(
      () =>
        this.stripe.payouts.list(
          { limit: 10, status: 'pending' },
          { stripeAccount: stripeAccountId }
        ),
      {
        maxAttempts: 3,
        initialDelayMs: 1000,
      }
    );
    return payouts.data;
  }
}

let _stripeConnectServiceInstance: StripeConnectService | null = null;

export const stripeConnectService = {
  getInstance(): StripeConnectService {
    if (!_stripeConnectServiceInstance) {
      _stripeConnectServiceInstance = new StripeConnectService();
    }
    return _stripeConnectServiceInstance;
  },
  async createExpressAccount(...args: Parameters<StripeConnectService['createExpressAccount']>) {
    return this.getInstance().createExpressAccount(...args);
  },
  async createAccountLink(...args: Parameters<StripeConnectService['createAccountLink']>) {
    return this.getInstance().createAccountLink(...args);
  },
  async getAccountStatus(...args: Parameters<StripeConnectService['getAccountStatus']>) {
    return this.getInstance().getAccountStatus(...args);
  },
  async checkAndUpdateTenantStatus(
    ...args: Parameters<StripeConnectService['checkAndUpdateTenantStatus']>
  ) {
    return this.getInstance().checkAndUpdateTenantStatus(...args);
  },
  async getAccountBalance(...args: Parameters<StripeConnectService['getAccountBalance']>) {
    return this.getInstance().getAccountBalance(...args);
  },
  async getUpcomingPayouts(...args: Parameters<StripeConnectService['getUpcomingPayouts']>) {
    return this.getInstance().getUpcomingPayouts(...args);
  },
  async createDashboardLoginLink(
    ...args: Parameters<StripeConnectService['createDashboardLoginLink']>
  ) {
    return this.getInstance().createDashboardLoginLink(...args);
  },
};
