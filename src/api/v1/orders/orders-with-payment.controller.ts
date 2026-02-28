/**
 * Orders with Payment Intent Controller
 * Handles combined Order + Payment Intent creation for mobile app
 *
 * This endpoint allows the app to create an order and payment intent in a single API call,
 * which is essential for a smooth user experience in the mobile app.
 */

import { Request, Response } from 'express';
import { logger } from '../../../infrastructure/logging/logger';
import { orderService } from '../../../domains/order/services';
import { paymentService } from '../../../domains/payment/services';
import { tenantService } from '../../../domains/tenant/services';
import { Tenant } from '../../../domains/tenant/models';
import { StripeTerminalAdapter } from '../../../adapters/stripe/stripe-terminal.adapter';
import { StripeConnectAdapter } from '../../../adapters/stripe/stripe-connect.adapter';
import { calculatePlatformFee, validateTenantForConnect } from '../../../utils/platform-fee';
import { ConfigurationError, AppError } from '../../../infrastructure/errors';
import { PaymentStatus } from '../../../domains/payment/models';
import { CreateOrderInput } from '../../../domains/order/models';
import { extractTenantId } from '../../../utils/request-helpers';

/**
 * Request body for creating order with payment intent
 */
interface CreateOrderWithPaymentIntentRequest {
  // Order data
  source: string;
  source_order_id: string;
  customer_id?: string;
  items: Array<{
    name: string;
    sku?: string;
    description?: string;
    quantity: number;
    unit_price: number;
    tax_rate?: number;
    metadata?: Record<string, any>;
  }>;
  currency?: string;
  subtotal?: number;
  tax_total?: number;
  shipping_total?: number;
  discount_total?: number;
  grand_total?: number;
  metadata?: Record<string, any>;
  affiliate_account_id?: string;

  // Payment data
  payment_method: 'terminal' | 'online'; // 'terminal' for POS/Tap-to-Pay, 'online' for Stripe Elements
  location_id?: string; // Required for Terminal
  reader_id?: string; // Optional for Terminal
  customer_stripe_id?: string; // Optional for Online payments (Stripe Customer ID)
}

/**
 * Response for order with payment intent creation
 */
interface CreateOrderWithPaymentIntentResponse {
  success: true;
  data: {
    order: any;
    payment: any;
    payment_intent: {
      payment_intent_id: string;
      client_secret: string;
      connection_token?: string; // Only for Terminal
      expires_at?: number; // Only for Terminal
      checkout_url?: string; // Only for Online (if redirect mode)
    };
  };
}

export class OrdersWithPaymentController {
  private getStripeTerminalAdapter(): StripeTerminalAdapter {
    const apiKey = process.env.STRIPE_SECRET_KEY;
    if (!apiKey) {
      throw new ConfigurationError(
        'STRIPE_SECRET_KEY_NOT_SET',
        'STRIPE_SECRET_KEY environment variable is not set',
        'Die Stripe-Konfiguration ist unvollständig. Bitte kontaktieren Sie den Administrator.'
      );
    }
    return new StripeTerminalAdapter(apiKey);
  }

  private getStripeConnectAdapter(): StripeConnectAdapter {
    // StripeConnectAdapter reads API key from ConfigService
    return new StripeConnectAdapter();
  }

  /**
   * POST /api/v1/orders/with-payment-intent
   * Create order and payment intent in a single API call
   *
   * This is the primary endpoint for the mobile app to create orders with payments.
   * It handles both Terminal (POS/Tap-to-Pay) and Online payment methods.
   *
   * Flow:
   * 1. Validate tenant has Stripe Connect account
   * 2. Create order
   * 3. Create payment intent (Terminal or Online)
   * 4. Store payment in database
   * 5. Return order + payment intent data
   */
  async createOrderWithPaymentIntent(req: Request, res: Response): Promise<void> {
    try {
      const input: CreateOrderWithPaymentIntentRequest = req.body;

      // Extract tenant ID from request (checks multiple sources)
      const tenantId = extractTenantId(req);

      // Validate required fields
      if (!input.source) {
        res.status(400).json({
          success: false,
          error: {
            message: 'source is required',
            code: 'VALIDATION_ERROR',
          },
        });
        return;
      }

      if (!input.source_order_id) {
        res.status(400).json({
          success: false,
          error: {
            message: 'source_order_id is required',
            code: 'VALIDATION_ERROR',
          },
        });
        return;
      }

      if (!input.items || input.items.length === 0) {
        res.status(400).json({
          success: false,
          error: {
            message: 'items array is required and must not be empty',
            code: 'VALIDATION_ERROR',
          },
        });
        return;
      }

      if (!input.payment_method || !['terminal', 'online'].includes(input.payment_method)) {
        res.status(400).json({
          success: false,
          error: {
            message: 'payment_method must be "terminal" or "online"',
            code: 'VALIDATION_ERROR',
          },
        });
        return;
      }

      // Check if Platform Admin in Platform View
      // Note: tenantId is already extracted above
      const isPlatformAdmin = (req as any).isPlatformAdmin || false;
      const headerTenantId = (req.headers['x-tenant-id'] || req.headers['X-Tenant-Id']) as string | undefined;
      const isPlatformView = !headerTenantId || headerTenantId === 'platform';

      // Get tenant (null for Platform View)
      let tenant: Tenant | null = null;
      if (!isPlatformView || !isPlatformAdmin) {
        if (!tenantId) {
          res.status(400).json({
            success: false,
            error: {
              message: 'Tenant ID is required',
              code: 'TENANT_ID_REQUIRED',
            },
          });
          return;
        }
        tenant = await tenantService.getTenantById(tenantId);
        if (!tenant) {
          res.status(404).json({
            success: false,
            error: {
              message: `Tenant ${tenantId} not found`,
              code: 'TENANT_NOT_FOUND',
            },
          });
          return;
        }

        // Validate tenant can accept Connect payments (only for normal tenants)
        const validation = validateTenantForConnect(tenant);
        if (!validation.valid) {
          res.status(400).json({
            success: false,
            error: {
              message: validation.error,
              code: 'STRIPE_CONNECT_NOT_CONFIGURED',
            },
          });
          return;
        }
      }

      // Step 1: Create order
      // For platform view, tenantId can be undefined, but for normal tenants it must be defined
      const orderInput: CreateOrderInput = {
        source: input.source,
        source_order_id: input.source_order_id,
        customer_id: input.customer_id,
        items: input.items.map((item) => ({
          name: item.name,
          sku: item.sku,
          description: item.description,
          quantity: item.quantity,
          unit_price: item.unit_price,
          tax_rate: item.tax_rate || 0,
          metadata: item.metadata,
        })),
        currency: input.currency || 'EUR',
        subtotal: input.subtotal,
        tax_total: input.tax_total,
        shipping_total: input.shipping_total || 0,
        discount_total: input.discount_total || 0,
        grand_total: input.grand_total,
        metadata: input.metadata,
        affiliate_account_id: input.affiliate_account_id,
      };

      // tenantId can be undefined for platform view, but orderService expects string | undefined
      const order = await orderService.createOrder(orderInput, tenantId || undefined);

      logger.info('Order created for payment intent', {
        orderId: order.id,
        source: order.source,
        tenantId,
        paymentMethod: input.payment_method,
      });

      // Step 2: Create payment intent based on payment method
      const amount = order.grand_total;
      const currency = order.currency || 'EUR';
      
      // Get Stripe account config (Platform vs Connect)
      const { StripeAccountResolver } = await import('../../../domains/tenant/services/stripe-account-resolver.service');
      const stripeConfig = StripeAccountResolver.getStripeAccountConfig(tenant, isPlatformAdmin, isPlatformView);
      const platformFeeCents = tenant && StripeAccountResolver.getPlatformFeePercent(tenant, isPlatformAdmin, isPlatformView) > 0
        ? Math.round(calculatePlatformFee(amount, { id: tenant.id, platform_fee_percent: tenant.platform_fee_percent }))
        : 0; // No fee for platform owner

      let paymentIntentResult: {
        payment_intent_id: string;
        client_secret: string;
        connection_token?: string;
        expires_at?: number;
        checkout_url?: string;
      };

      if (input.payment_method === 'terminal') {
        // Terminal Payment Intent (POS/Tap-to-Pay)
        const terminalAdapter = this.getStripeTerminalAdapter();
        
        // Platform View: Direct payment (no Connect)
        if (stripeConfig.useParentAccount) {
          const terminalResult = await terminalAdapter.createTerminalPaymentIntent({
            order_id: order.id,
            amount,
            currency,
            location_id: input.location_id,
            reader_id: input.reader_id,
            metadata: {
              ...input.metadata,
              source: 'mobile_app',
              tenant_name: 'MOJO Platform',
              ...(tenantId && { tenant_id: tenantId }),
            },
          });
          
          // For platform payments, we need to get the client_secret separately
          // The TerminalPaymentIntentResponse doesn't include client_secret, so we fetch it
          // stripeConfig is already defined above, reuse it
          const paymentIntent = await stripeConfig.stripeInstance.paymentIntents.retrieve(terminalResult.payment_intent_id);
          
          paymentIntentResult = {
            payment_intent_id: terminalResult.payment_intent_id,
            client_secret: paymentIntent.client_secret || '',
            connection_token: terminalResult.connection_token,
            expires_at: terminalResult.expires_at,
          };
        } else {
          // Normal Tenant: Stripe Connect
          // tenantId is guaranteed to be defined here because of the check above
          if (!tenantId) {
            res.status(400).json({
              success: false,
              error: {
                message: 'Tenant ID is required for Stripe Connect payments',
                code: 'TENANT_ID_REQUIRED',
              },
            });
            return;
          }
          const terminalResult = await terminalAdapter.createTerminalPaymentIntentWithConnect({
            order_id: order.id,
            tenant_id: tenantId,
            amount,
            currency,
            destination_account_id: stripeConfig.connectAccountId!,
            application_fee_amount: platformFeeCents,
            location_id: input.location_id,
            reader_id: input.reader_id,
            description: `Terminal payment for order ${order.id}`,
            metadata: {
              ...input.metadata,
              source: 'mobile_app',
              tenant_name: tenant!.name,
            },
          });
          
          paymentIntentResult = {
            payment_intent_id: terminalResult.payment_intent_id,
            client_secret: terminalResult.client_secret,
            connection_token: terminalResult.connection_token,
            expires_at: terminalResult.expires_at,
          };
        }
      } else {
        // Online Payment Intent (Stripe Elements/Checkout)
        if (stripeConfig.useParentAccount) {
          // Platform View: Direct payment (no Connect, no fees)
          const paymentIntent = await stripeConfig.stripeInstance.paymentIntents.create({
            amount: Math.round(amount * 100),
            currency: currency.toLowerCase(),
            customer: input.customer_stripe_id,
            description: `Online payment for order ${order.id}`,
            metadata: {
              order_id: order.id,
              ...(tenantId && { tenant_id: tenantId }),
              source: 'mobile_app',
              tenant_name: 'MOJO Platform',
              ...input.metadata,
            },
            automatic_payment_methods: {
              enabled: true,
            },
          });
          
          paymentIntentResult = {
            payment_intent_id: paymentIntent.id,
            client_secret: paymentIntent.client_secret!,
          };
        } else {
          // Normal Tenant: Stripe Connect with fees
          // tenantId is guaranteed to be defined here (checked above)
          if (!tenantId) {
            res.status(400).json({
              success: false,
              error: {
                message: 'Tenant ID is required for online payment with Connect',
                code: 'TENANT_ID_REQUIRED',
              },
            });
            return;
          }
          const connectAdapter = this.getStripeConnectAdapter();
          const connectResult = await connectAdapter.createDestinationCharge({
            amount,
            currency,
            customer_id: input.customer_stripe_id, // Optional
            destination_account_id: stripeConfig.connectAccountId!,
            application_fee_amount: platformFeeCents,
            description: `Online payment for order ${order.id}`,
            metadata: {
              order_id: order.id,
              tenant_id: tenantId,
              source: 'mobile_app',
              tenant_name: tenant!.name,
              ...input.metadata,
            },
          });
          
          paymentIntentResult = {
            payment_intent_id: connectResult.payment_intent_id,
            client_secret: connectResult.client_secret,
          };
        }
      }

      // Step 3: Store payment in database
      // Platform View: No Connect fields, no fees
      // Normal Tenant: With Connect fields and fees
      let payment;
      if (input.payment_method === 'terminal') {
        if (stripeConfig.useParentAccount) {
          // Platform View: Terminal payment without Connect
          // Note: createTerminalPayment sets tenant_id from order, so we don't pass it
          payment = await paymentService.createTerminalPayment({
            order_id: order.id,
            amount,
            currency,
            payment_method: 'card_present',
            location_id: input.location_id,
            reader_id: input.reader_id,
            metadata: {
              ...input.metadata,
              source: 'mobile_app',
              payment_method: input.payment_method,
              is_platform_payment: 'true',
              tenant_id: tenantId,
              provider_reference: paymentIntentResult.payment_intent_id,
              client_secret: paymentIntentResult.client_secret,
            },
          });
          
          // Update payment with provider_reference and client_secret after creation
          // since createTerminalPayment doesn't accept these fields directly
          await paymentService.updatePayment(payment.id, {
            provider_reference: paymentIntentResult.payment_intent_id,
            metadata: {
              ...payment.metadata,
              client_secret: paymentIntentResult.client_secret,
            },
          });
        } else {
          // Normal Tenant: Terminal payment with Connect
          // tenantId is guaranteed to be defined here (checked above)
          if (!tenantId) {
            res.status(400).json({
              success: false,
              error: {
                message: 'Tenant ID is required for Terminal payment with Connect',
                code: 'TENANT_ID_REQUIRED',
              },
            });
            return;
          }
          payment = await paymentService.createTerminalPaymentWithConnect({
            order_id: order.id,
            tenant_id: tenantId,
            amount,
            currency,
            provider_reference: paymentIntentResult.payment_intent_id,
            client_secret: paymentIntentResult.client_secret,
            destination_account_id: stripeConfig.connectAccountId!,
            application_fee_amount: platformFeeCents,
            location_id: input.location_id,
            reader_id: input.reader_id,
            metadata: {
              ...input.metadata,
              source: 'mobile_app',
              payment_method: input.payment_method,
            },
          });
        }
      } else {
        // Online payment
        const platformFeeEur = platformFeeCents / 100;
        const netAmountToTenant = amount - platformFeeEur;
        
        if (stripeConfig.useParentAccount) {
          // Platform View: Payment without Connect fields
          // For platform view, tenantId can be undefined, use empty string or null
          payment = await paymentService.createPayment({
            order_id: order.id,
            tenant_id: tenantId || '', // Use empty string for platform view
            amount,
            currency,
            provider: 'stripe',
            method: 'card',
            provider_reference: paymentIntentResult.payment_intent_id,
            status: PaymentStatus.PENDING,
            stripe_payment_intent_id: paymentIntentResult.payment_intent_id,
            // NO stripe_connected_account_id for platform
            platform_fee_amount: 0, // No fees for platform owner
            net_amount_to_tenant: amount, // Full amount (no fees deducted)
            metadata: {
              ...input.metadata,
              source: 'mobile_app',
              payment_method: input.payment_method,
              is_platform_payment: 'true',
            },
          });
        } else {
          // Normal Tenant: Payment with Connect fields
          payment = await paymentService.createPayment({
            order_id: order.id,
            tenant_id: tenantId,
            amount,
            currency,
            provider: 'stripe',
            method: 'card',
            provider_reference: paymentIntentResult.payment_intent_id,
            status: PaymentStatus.PENDING,
            stripe_payment_intent_id: paymentIntentResult.payment_intent_id,
            stripe_connected_account_id: stripeConfig.connectAccountId!,
            platform_fee_amount: platformFeeEur,
            net_amount_to_tenant: netAmountToTenant,
            metadata: {
              ...input.metadata,
              source: 'mobile_app',
              payment_method: input.payment_method,
            },
          });
        }
      }

      logger.info('Order with payment intent created', {
        orderId: order.id,
        paymentId: payment.id,
        paymentIntentId: paymentIntentResult.payment_intent_id,
        tenantId,
        amount,
        platformFeeCents,
        paymentMethod: input.payment_method,
      });

      // Step 4: Return combined response
      const response: CreateOrderWithPaymentIntentResponse = {
        success: true,
        data: {
          order: {
            id: order.id,
            status: order.status,
            source: order.source,
            source_order_id: order.source_order_id,
            customer_id: order.customer_id,
            grand_total: order.grand_total,
            currency: order.currency,
            items: order.items,
            created_at: order.created_at,
          },
          payment: {
            id: payment.id,
            status: payment.status,
            amount: payment.amount,
            currency: payment.currency,
            provider: payment.provider,
            method: payment.method,
          },
          payment_intent: paymentIntentResult,
        },
      };

      res.status(201).json(response);
    } catch (error: any) {
      logger.error('Error creating order with payment intent', {
        error: error.message,
        stack: error.stack,
        input: req.body,
        tenantId: (req as any).tenantId,
      });

      if (error instanceof AppError) {
        res.status(error.statusCode).json({
          success: false,
          error: error.toJSON(),
        });
        return;
      }

      res.status(500).json({
        success: false,
        error: {
          code: 'ORDER_PAYMENT_CREATION_FAILED',
          message: 'Die Bestellung mit Zahlung konnte nicht erstellt werden. Bitte versuchen Sie es erneut.',
        },
      });
    }
  }
}

export const ordersWithPaymentController = new OrdersWithPaymentController();

