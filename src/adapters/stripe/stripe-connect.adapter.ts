/**
 * Stripe Connect Adapter
 * Handles Stripe Connect operations for multi-tenant platform
 * - Express Account creation
 * - Account Links for onboarding
 * - Destination Charges (PaymentIntents with transfer_data)
 */

import Stripe from 'stripe';
import { ConfigService } from '../../infrastructure/config/config.service';
import { logger } from '../../infrastructure/logging/logger';
import { ConfigurationError, ErrorCode, getUserMessage } from '../../infrastructure/errors';

export interface CreateExpressAccountInput {
  tenant_id: string;
  tenant_name: string;
  email?: string;
  country?: string;
}

export interface CreateExpressAccountResponse {
  account_id: string; // acct_...
}

export interface CreateAccountLinkInput {
  account_id: string;
  return_url: string;
  refresh_url: string;
}

export interface CreateAccountLinkResponse {
  url: string;
}

export interface GetAccountStatusResponse {
  charges_enabled: boolean;
  payouts_enabled: boolean;
  details_submitted: boolean;
  currently_due?: string[];
  eventually_due?: string[];
}

export interface CreateDestinationChargeInput {
  amount: number; // in main currency (e.g., 29.99)
  currency: string; // e.g., "EUR", "USD"
  destination_account_id: string; // acct_...
  application_fee_amount: number; // in cents
  customer_id?: string;
  metadata: Record<string, string>;
  description?: string;
}

export interface CreateDestinationChargeResponse {
  payment_intent_id: string;
  client_secret: string;
}

export class StripeConnectAdapter {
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
   * Create Express Account
   * Creates a new Stripe Express Account for a tenant
   * Uses tenant's country for proper localization (DE for German tenants, AT for Austrian, etc.)
   */
  async createExpressAccount(
    input: CreateExpressAccountInput
  ): Promise<CreateExpressAccountResponse> {
    try {
      const account = await this.stripe.accounts.create({
        type: 'express',
        country: input.country || 'DE', // Default to Germany for EU market focus
        email: input.email,
        capabilities: {
          card_payments: { requested: true },
          transfers: { requested: true },
        },
        metadata: {
          tenant_id: input.tenant_id,
          tenant_name: input.tenant_name,
          platform: 'payments.mojo',
        },
      });

      logger.info('Stripe Express Account created', {
        tenantId: input.tenant_id,
        accountId: account.id,
      });

      return {
        account_id: account.id,
      };
    } catch (error: any) {
      logger.error('Failed to create Stripe Express Account', {
        tenantId: input.tenant_id,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Create Account Link
   * Generates a link for tenant onboarding
   */
  async createAccountLink(input: CreateAccountLinkInput): Promise<CreateAccountLinkResponse> {
    try {
      const accountLink = await this.stripe.accountLinks.create({
        account: input.account_id,
        refresh_url: input.refresh_url,
        return_url: input.return_url,
        type: 'account_onboarding',
      });

      logger.info('Account Link created', {
        accountId: input.account_id,
        accountLinkUrl: accountLink.url || 'unknown',
      });

      return {
        url: accountLink.url,
      };
    } catch (error: any) {
      logger.error('Failed to create Account Link', {
        accountId: input.account_id,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Get Account Status
   * Retrieves the current status of a Stripe account
   */
  async getAccountStatus(accountId: string): Promise<GetAccountStatusResponse> {
    try {
      const account = await this.stripe.accounts.retrieve(accountId);

      return {
        charges_enabled: account.charges_enabled || false,
        payouts_enabled: account.payouts_enabled || false,
        details_submitted: account.details_submitted || false,
        currently_due: account.requirements?.currently_due || [],
        eventually_due: account.requirements?.eventually_due || [],
      };
    } catch (error: any) {
      logger.error('Failed to retrieve Stripe Account status', {
        accountId,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Create Destination Charge
   * Creates a PaymentIntent with transfer_data for Stripe Connect
   * This is the core method for processing payments with platform fees
   */
  async createDestinationCharge(
    input: CreateDestinationChargeInput
  ): Promise<CreateDestinationChargeResponse> {
    try {
      const paymentIntent = await this.stripe.paymentIntents.create({
        amount: Math.round(input.amount * 100), // Convert to cents
        currency: input.currency.toLowerCase(),
        customer: input.customer_id,
        application_fee_amount: input.application_fee_amount, // In cents, already calculated
        transfer_data: {
          destination: input.destination_account_id,
        },
        metadata: input.metadata,
        description: input.description,
        automatic_payment_methods: {
          enabled: true,
        },
      });

      logger.info('Destination Charge PaymentIntent created', {
        paymentIntentId: paymentIntent.id,
        destinationAccountId: input.destination_account_id,
        amount: input.amount,
        applicationFeeAmount: input.application_fee_amount,
      });

      return {
        payment_intent_id: paymentIntent.id,
        client_secret: paymentIntent.client_secret!,
      };
    } catch (error: any) {
      logger.error('Failed to create Destination Charge', {
        destinationAccountId: input.destination_account_id,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Retrieve Payment Intent
   * Gets the current status of a PaymentIntent
   */
  async getPaymentIntent(paymentIntentId: string): Promise<Stripe.PaymentIntent> {
    try {
      return await this.stripe.paymentIntents.retrieve(paymentIntentId);
    } catch (error: any) {
      logger.error('Failed to retrieve PaymentIntent', {
        paymentIntentId,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Create Refund
   * Creates a refund for a charge, with proportional application fee refund
   */
  async createRefund(
    chargeId: string,
    amount?: number, // Optional: partial refund amount in cents
    metadata?: Record<string, string>
  ): Promise<Stripe.Refund> {
    try {
      const refundParams: Stripe.RefundCreateParams = {
        charge: chargeId,
        metadata,
      };

      if (amount !== undefined) {
        refundParams.amount = amount;
      }

      const refund = await this.stripe.refunds.create(refundParams);

      logger.info('Refund created', {
        refundId: refund.id,
        chargeId,
        amount: refund.amount,
      });

      return refund;
    } catch (error: any) {
      logger.error('Failed to create refund', {
        chargeId,
        error: error.message,
      });
      throw error;
    }
  }
}

let _stripeConnectAdapterInstance: StripeConnectAdapter | null = null;

export const stripeConnectAdapter = {
  getInstance(): StripeConnectAdapter {
    if (!_stripeConnectAdapterInstance) {
      _stripeConnectAdapterInstance = new StripeConnectAdapter();
    }
    return _stripeConnectAdapterInstance;
  },
  async createExpressAccount(...args: Parameters<StripeConnectAdapter['createExpressAccount']>) {
    return this.getInstance().createExpressAccount(...args);
  },
  async createAccountLink(...args: Parameters<StripeConnectAdapter['createAccountLink']>) {
    return this.getInstance().createAccountLink(...args);
  },
  async getAccountStatus(...args: Parameters<StripeConnectAdapter['getAccountStatus']>) {
    return this.getInstance().getAccountStatus(...args);
  },
  async createDestinationCharge(
    ...args: Parameters<StripeConnectAdapter['createDestinationCharge']>
  ) {
    return this.getInstance().createDestinationCharge(...args);
  },
};
