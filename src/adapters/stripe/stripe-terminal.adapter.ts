/**
 * Stripe Terminal Adapter
 * Handles Stripe Terminal-specific operations:
 * - Connection Token generation
 * - Terminal Payment Intent creation
 * - Terminal-specific payment processing
 */

import Stripe from 'stripe';

export interface TerminalConnectionTokenResponse {
  secret: string;
  expires_at: number;
}

export interface TerminalPaymentIntentResponse {
  payment_intent_id: string;
  connection_token: string;
  expires_at: number;
}

export interface CreateTerminalPaymentIntentInput {
  order_id: string;
  amount: number;
  currency: string;
  location_id?: string;
  reader_id?: string;
  metadata?: Record<string, any>;
}

/**
 * Input for Terminal Payment Intent with Stripe Connect
 * Used for multi-tenant payments where funds go to connected accounts
 */
export interface CreateTerminalPaymentIntentWithConnectInput {
  order_id: string;
  tenant_id: string;
  amount: number;
  currency: string;
  destination_account_id: string; // Stripe Connect Account ID (acct_...)
  application_fee_amount: number; // Platform fee in cents
  location_id?: string;
  reader_id?: string;
  description?: string;
  metadata?: Record<string, any>;
}

/**
 * Response for Terminal Payment Intent with Connect
 */
export interface TerminalPaymentIntentWithConnectResponse {
  payment_intent_id: string;
  client_secret: string;
  connection_token: string;
  expires_at: number;
  application_fee_amount: number;
  destination_account_id: string;
}

export class StripeTerminalAdapter {
  private stripe: Stripe;

  constructor(apiKey: string) {
    this.stripe = new Stripe(apiKey, {
      apiVersion: '2025-02-24.acacia',
    });
  }

  /**
   * Create a connection token for Terminal SDK
   * Connection tokens are short-lived (5-10 minutes) and used to authenticate
   * the Terminal SDK with Stripe's servers.
   */
  async createConnectionToken(locationId?: string): Promise<TerminalConnectionTokenResponse> {
    try {
      const params: Stripe.Terminal.ConnectionTokenCreateParams = {};

      // If location_id is provided, restrict token to that location
      if (locationId) {
        params.location = locationId;
      }

      const connectionToken = await this.stripe.terminal.connectionTokens.create(params);

      return {
        secret: connectionToken.secret,
        expires_at: Date.now() + 5 * 60 * 1000, // 5 minutes from now
      };
    } catch (error: any) {
      throw new Error(`Failed to create connection token: ${error.message}`);
    }
  }

  /**
   * Create a Payment Intent specifically for Terminal payments
   * Terminal Payment Intents use 'card_present' payment method type
   * and 'manual' capture method (recommended for Terminal)
   */
  async createTerminalPaymentIntent(
    input: CreateTerminalPaymentIntentInput
  ): Promise<TerminalPaymentIntentResponse> {
    try {
      // Create Payment Intent with Terminal-specific settings
      const paymentIntent = await this.stripe.paymentIntents.create({
        amount: Math.round(input.amount * 100), // Convert to cents
        currency: input.currency.toLowerCase(),
        payment_method_types: ['card_present'],
        capture_method: 'manual', // Recommended for Terminal - allows review before capture
        metadata: {
          order_id: input.order_id,
          source: 'pos',
          terminal_location_id: input.location_id || '',
          terminal_reader_id: input.reader_id || '',
          ...input.metadata,
        },
      });

      // Generate connection token for this payment
      const connectionToken = await this.createConnectionToken(input.location_id);

      return {
        payment_intent_id: paymentIntent.id,
        connection_token: connectionToken.secret,
        expires_at: connectionToken.expires_at,
      };
    } catch (error: any) {
      throw new Error(`Failed to create terminal payment intent: ${error.message}`);
    }
  }

  /**
   * Get Payment Intent status
   * Useful for checking payment status after Terminal collection
   */
  async getPaymentIntentStatus(paymentIntentId: string): Promise<{
    status: string;
    amount: number;
    currency: string;
    metadata: Record<string, string>;
  }> {
    try {
      const paymentIntent = await this.stripe.paymentIntents.retrieve(paymentIntentId);

      return {
        status: paymentIntent.status,
        amount: paymentIntent.amount / 100, // Convert from cents
        currency: paymentIntent.currency,
        metadata: paymentIntent.metadata as Record<string, string>,
      };
    } catch (error: any) {
      throw new Error(`Failed to retrieve payment intent: ${error.message}`);
    }
  }

  /**
   * Cancel a Payment Intent
   * Useful if payment collection is cancelled at Terminal
   */
  async cancelPaymentIntent(paymentIntentId: string): Promise<void> {
    try {
      await this.stripe.paymentIntents.cancel(paymentIntentId);
    } catch (error: any) {
      throw new Error(`Failed to cancel payment intent: ${error.message}`);
    }
  }

  /**
   * Capture a Payment Intent
   * Terminal payments are created with 'manual' capture, so they need
   * to be explicitly captured after successful collection
   */
  async capturePaymentIntent(paymentIntentId: string, amount?: number): Promise<void> {
    try {
      const params: Stripe.PaymentIntentCaptureParams = {};
      if (amount) {
        params.amount_to_capture = Math.round(amount * 100);
      }

      await this.stripe.paymentIntents.capture(paymentIntentId, params);
    } catch (error: any) {
      throw new Error(`Failed to capture payment intent: ${error.message}`);
    }
  }

  /**
   * Create a Terminal Payment Intent with Stripe Connect (Destination Charge)
   * Used for multi-tenant payments where:
   * - Payment is collected via Terminal (card_present / Tap-to-Pay)
   * - Funds are transferred to the connected account
   * - Platform fee is deducted automatically
   *
   * Supports:
   * - Physical card readers (Stripe Terminal hardware)
   * - Tap-to-Pay on iPhone/Android (mobile_tap_to_pay)
   */
  async createTerminalPaymentIntentWithConnect(
    input: CreateTerminalPaymentIntentWithConnectInput
  ): Promise<TerminalPaymentIntentWithConnectResponse> {
    try {
      // Create Payment Intent with Terminal + Stripe Connect settings
      const paymentIntent = await this.stripe.paymentIntents.create({
        amount: Math.round(input.amount * 100), // Convert to cents
        currency: input.currency.toLowerCase(),
        payment_method_types: ['card_present'],
        capture_method: 'manual', // Recommended for Terminal - allows review before capture
        // Stripe Connect: Transfer to connected account with platform fee
        application_fee_amount: input.application_fee_amount,
        transfer_data: {
          destination: input.destination_account_id,
        },
        description: input.description || `Terminal payment for order ${input.order_id}`,
        metadata: {
          order_id: input.order_id,
          tenant_id: input.tenant_id,
          source: 'terminal_mobile',
          terminal_location_id: input.location_id || '',
          terminal_reader_id: input.reader_id || '',
          platform_fee_cents: String(input.application_fee_amount),
          ...input.metadata,
        },
      });

      // Generate connection token for Terminal SDK
      const connectionToken = await this.createConnectionToken(input.location_id);

      return {
        payment_intent_id: paymentIntent.id,
        client_secret: paymentIntent.client_secret!,
        connection_token: connectionToken.secret,
        expires_at: connectionToken.expires_at,
        application_fee_amount: input.application_fee_amount,
        destination_account_id: input.destination_account_id,
      };
    } catch (error: any) {
      throw new Error(`Failed to create terminal payment intent with connect: ${error.message}`);
    }
  }

  /**
   * Capture a Payment Intent with Connect
   * Same as regular capture, but logs Connect-specific details
   */
  async capturePaymentIntentWithConnect(
    paymentIntentId: string,
    amount?: number
  ): Promise<{
    captured_amount: number;
    application_fee_amount: number | null;
    transfer_id: string | null;
  }> {
    try {
      const params: Stripe.PaymentIntentCaptureParams = {};
      if (amount) {
        params.amount_to_capture = Math.round(amount * 100);
      }

      const paymentIntent = await this.stripe.paymentIntents.capture(paymentIntentId, params);

      // After capture, the full amount is captured (or the specified amount_to_capture)
      const capturedAmount = amount ? amount : paymentIntent.amount / 100;

      return {
        captured_amount: capturedAmount,
        application_fee_amount: paymentIntent.application_fee_amount
          ? paymentIntent.application_fee_amount / 100
          : null,
        transfer_id:
          paymentIntent.transfer_data?.destination?.toString() || null,
      };
    } catch (error: any) {
      throw new Error(`Failed to capture payment intent with connect: ${error.message}`);
    }
  }
}
