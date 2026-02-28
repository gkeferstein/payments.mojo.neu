/**
 * WooCommerce Webhook Handler
 * Handles incoming orders from WooCommerce Plugin
 * 
 * Flow:
 * 1. WooCommerce Plugin sends order data after "Bestellung aufgeben"
 * 2. Backend validates critical fields (email, amount, items)
 * 3. Backend checks if Payment Mode is active
 * 4. Backend creates Order + Checkout
 * 5. Backend returns checkout_url for redirect
 */

import crypto from 'crypto';
import { Request, Response } from 'express';
import { extractTenantId } from '../../../utils/request-helpers';
import { logger } from '../../../infrastructure/logging/logger';
import { tenantChannelConfigService } from '../../../domains/tenant/services/tenant-channel-config.service';
import { orderService } from '../../../domains/order/services';
import { paymentService } from '../../../domains/payment/services';
import { customerService } from '../../../domains/customer/services';
import { tenantRepository } from '../../../domains/tenant/repositories';
import { stripeClient } from '../../../adapters/stripe';
import { CreateOrderInput } from '../../../domains/order/models';
import { CreateCheckoutInput, CustomerInput, OrderItemInput } from '../../../domains/checkout/models';
import { PaymentStatus } from '../../../domains/payment/models';

interface WooCommerceWebhookBody {
  order_id: number;
  order_key: string;
  status: string;
  total: string;
  currency: string;
  billing: {
    email: string;
    first_name?: string;
    last_name?: string;
    phone?: string;
    company?: string;
    address_1?: string;
    address_2?: string;
    city?: string;
    postcode?: string;
    state?: string;
    country?: string;
  };
  line_items: Array<{
    name: string;
    quantity: number;
    total: string;
    subtotal?: string;
    sku?: string;
    product_id?: number;
    variation_id?: number;
  }>;
  return_url: string;
}

/**
 * Validate critical fields from WooCommerce order
 */
function validateWooCommerceOrder(body: WooCommerceWebhookBody): void {
  // Email validation
  if (!body.billing?.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.billing.email)) {
    throw new Error('Valid customer email is required');
  }

  // Amount validation
  const total = parseFloat(body.total);
  if (isNaN(total) || total <= 0) {
    throw new Error('Order total must be greater than 0');
  }

  // Items validation
  if (!body.line_items || body.line_items.length === 0) {
    throw new Error('At least one item is required');
  }

  // Currency validation
  if (!body.currency || body.currency.length !== 3) {
    throw new Error('Valid currency code is required (ISO 4217)');
  }
}

/**
 * Map WooCommerce order to CreateOrderInput
 */
function mapWooCommerceToOrderInput(
  body: WooCommerceWebhookBody,
  customerId: string | undefined
): CreateOrderInput {
  const items: OrderItemInput[] = body.line_items.map((item) => {
    const quantity = item.quantity || 1;
    const total = parseFloat(item.total || '0');
    const unitPrice = total / quantity;

    return {
      name: item.name,
      quantity,
      unit_price: unitPrice,
      sku: item.sku,
      metadata: {
        woocommerce_product_id: item.product_id,
        woocommerce_variation_id: item.variation_id,
      },
    };
  });

  const subtotal = body.line_items.reduce((sum, item) => {
    return sum + parseFloat(item.subtotal || item.total || '0');
  }, 0);

  const total = parseFloat(body.total);
  const taxTotal = total - subtotal; // Simplified - WooCommerce provides tax separately

  return {
    source: 'woocommerce',
    source_order_id: String(body.order_id),
    customer_id: customerId || undefined,
    status: 'pending',
    currency: body.currency.toUpperCase(),
    items,
    subtotal,
    tax_total: taxTotal > 0 ? taxTotal : 0,
    shipping_total: 0, // WooCommerce handles shipping separately
    discount_total: 0, // WooCommerce handles discounts separately
    grand_total: total,
    metadata: {
      woocommerce_order_id: body.order_id,
      woocommerce_order_key: body.order_key,
      billing_email: body.billing.email,
      billing_first_name: body.billing.first_name,
      billing_last_name: body.billing.last_name,
      billing_phone: body.billing.phone,
      billing_company: body.billing.company,
      billing_address_1: body.billing.address_1,
      billing_address_2: body.billing.address_2,
      billing_city: body.billing.city,
      billing_postcode: body.billing.postcode,
      billing_state: body.billing.state,
      billing_country: body.billing.country,
    },
    skip_invoice: false, // Payment Mode: create invoices
  };
}

/**
 * Map WooCommerce order to CreateCheckoutInput
 */
function mapWooCommerceToCheckoutInput(
  body: WooCommerceWebhookBody,
  orderId: string
): CreateCheckoutInput {
  const customer: CustomerInput = {
    email: body.billing.email,
    first_name: body.billing.first_name,
    last_name: body.billing.last_name,
    phone: body.billing.phone,
    address: {
      street: body.billing.address_1,
      city: body.billing.city,
      postal_code: body.billing.postcode,
      country: body.billing.country,
    },
  };

  const items: OrderItemInput[] = body.line_items.map((item) => {
    const quantity = item.quantity || 1;
    const total = parseFloat(item.total || '0');
    const unitPrice = total / quantity;

    return {
      name: item.name,
      quantity,
      unit_price: unitPrice,
      sku: item.sku,
    };
  });

  // Build return URLs
  const returnUrl = body.return_url || '';
  const successUrl = returnUrl.includes('?') 
    ? `${returnUrl}&order_id=${body.order_id}&status=success`
    : `${returnUrl}?order_id=${body.order_id}&status=success`;
  const cancelUrl = returnUrl.includes('?')
    ? `${returnUrl}&order_id=${body.order_id}&status=cancelled`
    : `${returnUrl}?order_id=${body.order_id}&status=cancelled`;

  return {
    channel: 'woocommerce',
    channel_order_id: String(body.order_id),
    customer,
    items,
    currency: body.currency.toUpperCase(),
    payment: {
      provider: 'stripe',
      ui_mode: 'redirect', // Always redirect for WooCommerce
    },
    return_urls: {
      success: successUrl,
      cancel: cancelUrl,
    },
    metadata: {
      woocommerce_order_id: body.order_id,
      woocommerce_order_key: body.order_key,
      order_id: orderId,
    },
  };
}

/**
 * Create Stripe Checkout Session
 */
async function createStripeCheckoutSession(
  checkoutInput: CreateCheckoutInput,
  orderId: string,
  tenantId: string
): Promise<{ checkout_url: string; payment_id: string }> {
  // Get tenant's Stripe Connect account
  const tenant = await tenantRepository.findById(tenantId);
  if (!tenant?.stripe_connected_account_id) {
    throw new Error('Tenant Stripe Connect account not found. Please complete onboarding.');
  }

  // Get Stripe instance (platform account)
  const stripe = stripeClient();

  // Prepare line items for Stripe
  const lineItems = checkoutInput.items.map((item) => ({
    name: item.name,
    description: item.description,
    quantity: item.quantity,
    amount: Math.round(item.unit_price * 100), // Convert to cents
    currency: (checkoutInput.currency || 'EUR').toLowerCase(),
  }));

  // Create checkout session with Stripe Connect
  const session = await stripe.checkout.sessions.create(
    {
      customer_email: checkoutInput.customer.email,
      line_items: lineItems.map((item) => ({
        price_data: {
          currency: item.currency,
          product_data: {
            name: item.name,
            description: item.description,
          },
          unit_amount: item.amount,
        },
        quantity: item.quantity,
      })),
      mode: 'payment',
      success_url: checkoutInput.return_urls.success,
      cancel_url: checkoutInput.return_urls.cancel,
      metadata: {
        ...checkoutInput.metadata,
        order_id: orderId,
        tenant_id: tenantId,
      },
    },
    {
      stripeAccount: tenant.stripe_connected_account_id,
    }
  );

  if (!session.url) {
    throw new Error('Stripe Checkout session URL not generated');
  }

  // Create payment record
  const amount = checkoutInput.items.reduce((sum, item) => {
    return sum + item.unit_price * item.quantity;
  }, 0);

  const payment = await paymentService.createPayment({
    order_id: orderId,
    tenant_id: tenantId,
    provider: 'stripe',
    amount,
    currency: checkoutInput.currency || 'EUR',
    status: PaymentStatus.PENDING,
    provider_reference: session.payment_intent as string,
    stripe_payment_intent_id: session.payment_intent as string,
    stripe_connected_account_id: tenant.stripe_connected_account_id,
    metadata: {
      checkout_session_id: session.id,
      woocommerce_order_id: checkoutInput.metadata?.woocommerce_order_id,
    },
  });

  return {
    checkout_url: session.url,
    payment_id: payment.id,
  };
}

/**
 * Handle WooCommerce webhook
 * POST /api/v1/webhooks/woocommerce
 */
export async function handleWooCommerceWebhook(req: Request, res: Response): Promise<void> {
  try {
    // Extract tenant ID from header
    const tenantId = extractTenantId(req);
    if (!tenantId) {
      res.status(400).json({
        success: false,
        error: {
          message: 'Tenant ID is required (X-Tenant-ID header)',
          code: 'MISSING_TENANT_ID',
        },
      });
      return;
    }

    // Verify WooCommerce webhook signature (X-WC-Webhook-Signature header)
    const wcSignature = req.headers['x-wc-webhook-signature'] as string | undefined;
    if (wcSignature) {
      // Look up the decrypted WooCommerce webhook secret from the tenant's channel config
      const webhookSecret = await tenantChannelConfigService.getDecryptedWebhookSecret(tenantId, 'woocommerce');
      if (webhookSecret) {
        const rawBody = (req as any).rawBody || JSON.stringify(req.body);
        const expectedSignature = crypto
          .createHmac('sha256', webhookSecret)
          .update(rawBody, 'utf8')
          .digest('base64');

        if (wcSignature !== expectedSignature) {
          logger.warn('WooCommerce webhook signature verification failed', { tenantId });
          res.status(401).json({
            success: false,
            error: { message: 'Invalid webhook signature', code: 'INVALID_SIGNATURE' },
          });
          return;
        }
        logger.debug('WooCommerce webhook signature verified', { tenantId });
      } else {
        logger.warn('WooCommerce webhook received with signature but no secret configured', { tenantId });
      }
    } else {
      logger.warn('WooCommerce webhook received without signature header', { tenantId });
    }

    const body = req.body as WooCommerceWebhookBody;

    // Validate critical fields
    try {
      validateWooCommerceOrder(body);
    } catch (error: any) {
      logger.error('WooCommerce webhook validation failed', {
        tenantId,
        error: error.message,
        orderId: body.order_id,
      });
      res.status(400).json({
        success: false,
        error: {
          message: error.message,
          code: 'VALIDATION_ERROR',
        },
      });
      return;
    }

    // Get channel config
    const config = await tenantChannelConfigService.getChannelConfig(tenantId, 'woocommerce');
    if (!config) {
      res.status(404).json({
        success: false,
        error: {
          message: 'WooCommerce configuration not found',
          code: 'CONFIG_NOT_FOUND',
        },
      });
      return;
    }

    // Check if Payment Mode is active
    const configData = config.config || {};
    const isPaymentMode = !configData.shadow_mode && configData.use_payment_hub;

    if (!isPaymentMode) {
      // Shadow Mode: Just acknowledge, order will be synced via sync job
      logger.info('WooCommerce webhook received in Shadow Mode', {
        tenantId,
        orderId: body.order_id,
      });
      res.status(200).json({
        success: true,
        message: 'Order will be synced via scheduled sync job',
        sync_required: true,
      });
      return;
    }

    // Payment Mode: Create order and checkout
    logger.info('Processing WooCommerce order in Payment Mode', {
      tenantId,
      orderId: body.order_id,
    });

    // Create or get customer
    let customerId: string | undefined;
    try {
      const customer = await customerService.createOrUpdateCustomerForTenant(
        {
          email: body.billing.email,
          first_name: body.billing.first_name,
          last_name: body.billing.last_name,
          phone: body.billing.phone,
          company: body.billing.company,
          address_line1: body.billing.address_1,
          address_line2: body.billing.address_2,
          city: body.billing.city,
          postal_code: body.billing.postcode,
          country: body.billing.country,
        },
        tenantId
      );
      customerId = customer.id;
    } catch (error: any) {
      logger.warn('Failed to create/update customer', {
        tenantId,
        email: body.billing.email,
        error: error.message,
      });
      // Continue without customer_id - not critical
    }

    // Create order
    const orderInput = mapWooCommerceToOrderInput(body, customerId);
    const order = await orderService.createOrder(orderInput, tenantId);

    // Create checkout
    const checkoutInput = mapWooCommerceToCheckoutInput(body, order.id);
    const { checkout_url, payment_id } = await createStripeCheckoutSession(
      checkoutInput,
      order.id,
      tenantId
    );

    logger.info('WooCommerce checkout created', {
      tenantId,
      orderId: order.id,
      wcOrderId: body.order_id,
      checkoutUrl: checkout_url,
    });

    res.status(200).json({
      success: true,
      checkout_url,
      order_id: order.id,
      payment_id,
    });
  } catch (error: any) {
    logger.error('Error handling WooCommerce webhook', {
      error: error.message,
      stack: error.stack,
      tenantId: extractTenantId(req),
    });
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Internal server error',
        code: 'INTERNAL_ERROR',
      },
    });
  }
}
