/**
 * Stripe Checkout Adapter
 * Handles Stripe Checkout operations for web payments:
 * - Payment Intent creation for Embedded Checkout (Stripe Elements)
 * - Checkout Session creation for Redirect Checkout (Stripe Checkout)
 */

import Stripe from 'stripe';

export interface CreatePaymentIntentInput {
  amount: number; // in main currency (e.g., 29.99)
  currency: string; // e.g., "EUR", "USD"
  customer_id?: string;
  metadata: Record<string, string>;
  description?: string;
}

export interface CreatePaymentIntentResponse {
  id: string; // Payment Intent ID
  client_secret: string; // For Stripe Elements
}

export interface CreateCheckoutSessionInput {
  customer_id?: string;
  line_items: Array<{
    name: string;
    description?: string;
    quantity: number;
    amount: number; // in cents
    currency?: string;
  }>;
  success_url: string;
  cancel_url: string;
  metadata: Record<string, string>;
}

export interface CreateCheckoutSessionResponse {
  id: string; // Checkout Session ID
  url: string; // Redirect URL
}

export class StripeCheckoutAdapter {
  private stripe: Stripe;
  private publishableKey: string;

  constructor(apiKey: string, publishableKey: string) {
    this.stripe = new Stripe(apiKey, {
      apiVersion: '2025-02-24.acacia',
    });
    this.publishableKey = publishableKey;
  }

  /**
   * Create a Payment Intent for Embedded Checkout (Stripe Elements)
   * Used when customer stays on the merchant's website
   */
  async createPaymentIntent(input: CreatePaymentIntentInput): Promise<CreatePaymentIntentResponse> {
    try {
      const paymentIntent = await this.stripe.paymentIntents.create({
        amount: Math.round(input.amount * 100), // Convert to cents
        currency: input.currency.toLowerCase(),
        customer: input.customer_id,
        metadata: input.metadata,
        description: input.description,
        automatic_payment_methods: {
          enabled: true,
        },
      });

      return {
        id: paymentIntent.id,
        client_secret: paymentIntent.client_secret!,
      };
    } catch (error: any) {
      throw new Error(`Failed to create payment intent: ${error.message}`);
    }
  }

  /**
   * Create a Checkout Session for Redirect Checkout (Stripe Checkout)
   * Used when customer is redirected to Stripe's hosted checkout page
   */
  async createCheckoutSession(
    input: CreateCheckoutSessionInput
  ): Promise<CreateCheckoutSessionResponse> {
    try {
      const session = await this.stripe.checkout.sessions.create({
        customer: input.customer_id,
        line_items: input.line_items.map((item) => ({
          price_data: {
            currency: item.currency || 'eur',
            product_data: {
              name: item.name,
              description: item.description,
            },
            unit_amount: item.amount, // Already in cents
          },
          quantity: item.quantity,
        })),
        mode: 'payment',
        success_url: input.success_url,
        cancel_url: input.cancel_url,
        metadata: input.metadata,
      });

      if (!session.url) {
        throw new Error('Checkout session URL not generated');
      }

      return {
        id: session.id,
        url: session.url,
      };
    } catch (error: any) {
      throw new Error(`Failed to create checkout session: ${error.message}`);
    }
  }

  /**
   * Get publishable key for Stripe Elements
   */
  getPublishableKey(): string {
    return this.publishableKey;
  }

  /**
   * Retrieve Payment Intent status
   * Useful for checking payment status after confirmation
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
}
