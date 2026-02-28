/**
 * Onboarding Controller
 * Handles onboarding-specific API endpoints
 *
 * POST /simulate-first-payment
 *   Creates a real order + payment in sandbox mode, then simulates
 *   a successful payment webhook. This gives the user real data in
 *   their dashboard immediately after onboarding.
 */

import { Request, Response } from 'express';
import { orderService } from '../../../domains/order/services';
import { paymentService } from '../../../domains/payment/services';
import { productService } from '../../../domains/product/services';
import { webhookSimulatorService } from '../webhooks/webhook-simulator.service';
import { PaymentStatus } from '../../../domains/payment/models';
import { createId } from '../../../utils/id';
import { logger } from '../../../infrastructure/logging/logger';

/**
 * POST /api/v1/onboarding/simulate-first-payment
 *
 * Creates order + payment from the user's first product, then simulates
 * a successful payment. Only works in SANDBOX_MODE.
 *
 * Body: { product_id: string }
 * Returns: { success: true, data: { order, payment } }
 */
export async function simulateFirstPayment(req: Request, res: Response): Promise<void> {
  try {
    // Guard: SANDBOX_MODE only
    if (process.env.SANDBOX_MODE !== 'true' && process.env.SANDBOX_MODE !== '1') {
      res.status(403).json({
        success: false,
        error: {
          message: 'First payment simulation is only available in SANDBOX_MODE',
          code: 'SANDBOX_MODE_REQUIRED',
        },
      });
      return;
    }

    const { product_id } = req.body;

    if (!product_id) {
      res.status(400).json({
        success: false,
        error: {
          message: 'product_id is required',
          code: 'MISSING_PRODUCT_ID',
        },
      });
      return;
    }

    // Get tenant from request context (set by authenticate middleware)
    const tenantId = (req as any).tenantId || (req as any).tenant_id;

    // 1. Fetch the product
    const product = await productService.getProductById(product_id);
    if (!product) {
      res.status(404).json({
        success: false,
        error: {
          message: 'Product not found',
          code: 'PRODUCT_NOT_FOUND',
        },
      });
      return;
    }

    const price = product.price || 0;
    const productName = product.name || 'Behandlung';

    // 2. Create order with the product
    const order = await orderService.createOrder(
      {
        source: 'onboarding',
        source_order_id: `onboarding-first-payment-${createId()}`,
        items: [
          {
            name: productName,
            quantity: 1,
            unit_price: price,
          },
        ],
        currency: 'EUR',
        grand_total: price,
        subtotal: price,
        tax_total: 0,
        shipping_total: 0,
        discount_total: 0,
        metadata: { source: 'onboarding', simulated: true },
      },
      tenantId
    );

    // 3. Create payment with sandbox provider_reference
    const sandboxProviderRef = `pi_sandbox_onboarding_${createId()}`;
    const payment = await paymentService.createPayment({
      order_id: order.id,
      tenant_id: tenantId,
      amount: price,
      currency: 'EUR',
      provider: 'stripe',
      method: 'card',
      provider_reference: sandboxProviderRef,
      stripe_payment_intent_id: sandboxProviderRef,
      status: PaymentStatus.PENDING,
      metadata: { source: 'onboarding', simulated: true },
    });

    // 4. Simulate successful payment (reuses webhook simulator logic)
    await webhookSimulatorService.simulateStripeWebhook({
      payment_id: payment.id,
      event_type: 'payment_intent.succeeded',
    });

    logger.info('[ONBOARDING] First payment simulated successfully', {
      tenantId,
      orderId: order.id,
      paymentId: payment.id,
      productId: product_id,
      amount: price,
    });

    res.status(200).json({
      success: true,
      message: 'First payment simulated successfully',
      data: {
        order: {
          id: order.id,
          grand_total: order.grand_total,
          currency: order.currency,
          status: 'paid',
        },
        payment: {
          id: payment.id,
          amount: price,
          status: 'succeeded',
        },
        product: {
          name: productName,
          price,
        },
      },
    });
  } catch (error: any) {
    logger.error('[ONBOARDING] Error simulating first payment', {
      error: error.message,
      stack: error.stack,
      input: req.body,
    });

    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Error simulating first payment',
        code: 'ONBOARDING_SIMULATION_ERROR',
      },
    });
  }
}
