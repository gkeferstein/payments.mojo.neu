/**
 * Checkout Service
 * Orchestrates the checkout flow: creates customer → order → Stripe Checkout Session/PaymentIntent.
 * Supports both embedded (Stripe Elements) and redirect (Stripe hosted) modes.
 *
 * Connect: All Stripe calls use the tenant's connected account via `stripeAccount` option.
 */

import { stripeClient } from '../../../adapters/stripe';
import { orderService } from '../../order/services/order.service';
import { customerService } from '../../customer/services/customer.service';
import { logger } from '../../../infrastructure/logging/logger';
import { createId } from '../../../utils/id';
import {
  CreateCheckoutInput,
  CheckoutResponse,
  CheckoutStatusResponse,
  CheckoutStatus,
} from '../models';
import { tenantRepository } from '../../tenant/repositories';

export class CheckoutService {
  /**
   * Create a checkout session.
   *
   * Flow:
   * 1. Resolve or create customer
   * 2. Create internal order (with items)
   * 3. Create Stripe Checkout Session or PaymentIntent on the tenant's connected account
   * 4. Return client_secret (embedded) or redirect_url (redirect)
   */
  async createCheckout(
    input: CreateCheckoutInput,
    tenantId?: string
  ): Promise<CheckoutResponse> {
    const checkoutId = createId();
    const currency = input.currency || 'EUR';
    const uiMode = input.payment?.ui_mode || 'redirect';

    // 1. Resolve tenant's Stripe connected account
    let stripeAccountId: string | undefined;
    if (tenantId) {
      const tenant = await tenantRepository.findById(tenantId);
      stripeAccountId = tenant?.stripe_connected_account_id || undefined;
    }

    // 2. Find or create customer
    let customerId: string | undefined;
    let customerEmail: string | undefined;
    if (input.customer?.email) {
      customerEmail = input.customer.email;
      try {
        // Use tenant-isolated lookup when tenantId is available
        const existing = tenantId
          ? await customerService.getCustomerByEmailAndTenant(input.customer.email, tenantId)
          : await customerService.getCustomerByEmail(input.customer.email);

        if (existing) {
          customerId = existing.id;
        } else {
          // createOrUpdateCustomerForTenant handles upsert with tenant isolation
          const created = tenantId
            ? await customerService.createOrUpdateCustomerForTenant(
                {
                  email: input.customer.email,
                  first_name: input.customer.first_name,
                  last_name: input.customer.last_name,
                  phone: input.customer.phone,
                },
                tenantId
              )
            : await customerService.createOrUpdateCustomer({
                email: input.customer.email,
                first_name: input.customer.first_name,
                last_name: input.customer.last_name,
                phone: input.customer.phone,
              });
          customerId = created.id;
        }
      } catch (error: any) {
        logger.warn('Could not resolve customer for checkout', {
          email: input.customer.email,
          error: error.message,
        });
      }
    }

    // 3. Create internal order
    const orderItems = input.items.map((item) => ({
      name: item.name,
      description: item.description,
      quantity: item.quantity,
      unit_price: item.unit_price,
      tax_rate: item.tax_rate,
      sku: item.sku,
      metadata: item.metadata,
    }));

    const order = await orderService.createOrder(
      {
        customer_id: customerId,
        source: input.channel || 'checkout',
        source_order_id: input.channel_order_id || checkoutId,
        currency,
        items: orderItems,
        metadata: {
          ...input.metadata,
          checkout_id: checkoutId,
          ui_mode: uiMode,
        },
      },
      tenantId
    );

    // 4. Create Stripe session on the connected account
    const stripe = stripeClient();
    const stripeOptions = stripeAccountId ? { stripeAccount: stripeAccountId } : {};

    let clientSecret: string | undefined;
    let redirectUrl: string | undefined;
    let paymentId: string | undefined;
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 min

    if (uiMode === 'embedded') {
      // Embedded mode: create PaymentIntent → return client_secret for Stripe Elements
      const paymentIntent = await stripe.paymentIntents.create(
        {
          amount: Math.round(order.grand_total * 100),
          currency: currency.toLowerCase(),
          metadata: {
            checkout_id: checkoutId,
            order_id: order.id,
            tenant_id: tenantId || '',
          },
          automatic_payment_methods: { enabled: true },
        },
        stripeOptions
      );
      clientSecret = paymentIntent.client_secret || undefined;
      paymentId = paymentIntent.id;
    } else {
      // Redirect mode: create Checkout Session → return redirect URL
      const session = await stripe.checkout.sessions.create(
        {
          line_items: input.items.map((item) => ({
            price_data: {
              currency: currency.toLowerCase(),
              product_data: {
                name: item.name,
                description: item.description || undefined,
              },
              unit_amount: Math.round(item.unit_price * 100),
            },
            quantity: item.quantity,
          })),
          mode: 'payment',
          success_url: input.return_urls.success,
          cancel_url: input.return_urls.cancel,
          customer_email: customerEmail,
          metadata: {
            checkout_id: checkoutId,
            order_id: order.id,
            tenant_id: tenantId || '',
          },
          expires_at: Math.floor(expiresAt.getTime() / 1000),
        },
        stripeOptions
      );
      redirectUrl = session.url || undefined;
      paymentId = session.payment_intent as string;
    }

    logger.info('Checkout created', {
      checkoutId,
      orderId: order.id,
      uiMode,
      tenantId,
      grandTotal: order.grand_total,
      currency,
    });

    return {
      checkout_id: checkoutId,
      order_id: order.id,
      payment_id: paymentId || '',
      customer_id: customerId || '',
      customer_email: customerEmail,
      ui_mode: uiMode,
      client_secret: clientSecret,
      publishable_key: uiMode === 'embedded'
        ? process.env.STRIPE_PUBLISHABLE_KEY
        : undefined,
      redirect_url: redirectUrl,
      expires_at: expiresAt,
      status: CheckoutStatus.PENDING,
    };
  }

  /**
   * Get checkout status by looking up the associated order.
   */
  async getCheckoutStatus(
    checkoutId: string,
    tenantId?: string
  ): Promise<CheckoutStatusResponse> {
    // Find order by checkout_id stored in metadata
    const order = await orderService.findBySource('checkout', checkoutId, tenantId);

    if (!order) {
      throw new Error(`Checkout ${checkoutId} not found`);
    }

    // Map order status to checkout status
    let status = CheckoutStatus.PENDING;
    if (order.status === 'paid' || order.status === 'completed') {
      status = CheckoutStatus.COMPLETED;
    } else if (order.status === 'cancelled') {
      status = CheckoutStatus.CANCELLED;
    } else if (order.status === 'processing') {
      status = CheckoutStatus.PROCESSING;
    }

    return {
      checkout_id: checkoutId,
      order_id: order.id,
      status,
      amount: order.grand_total,
      currency: order.currency,
    };
  }
}

export const checkoutService = new CheckoutService();
