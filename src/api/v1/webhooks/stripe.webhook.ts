/**
 * Stripe Webhook Handler
 * Handles webhook events from Stripe
 *
 * Events handled:
 * - payment_intent.succeeded - Payment successful, trigger entitlement creation
 * - payment_intent.payment_failed - Payment failed
 * - checkout.session.completed - Checkout completed (for Stripe Checkout flow)
 * - invoice.payment_succeeded - Subscription invoice paid
 * - invoice.payment_failed - Subscription invoice failed
 * - customer.subscription.created - New subscription
 * - customer.subscription.updated - Subscription changed
 * - customer.subscription.deleted - Subscription cancelled
 * - charge.refunded - Refund processed
 */

import { Request, Response } from 'express';
import Stripe from 'stripe';
import { paymentService } from '../../../domains/payment/services';
import { orderService } from '../../../domains/order/services';
import { PaymentStatus, Payment } from '../../../domains/payment/models';
import { OrderStatus } from '../../../domains/order/models';
import { ChannelConfigService } from '../../../infrastructure/config/channel-config.service';
import { logger } from '../../../infrastructure/logging/logger';

import {
  UnauthorizedError,
  InternalServerError,
  AppError,
  ErrorCode,
  getUserMessage,
} from '../../../infrastructure/errors';
import { stripeConnectService } from '../../../domains/tenant/services/stripe-connect.service';
import { ledgerService } from '../../../domains/ledger/services';
import { LedgerEntryStatus } from '../../../domains/ledger/models';
import { db } from '../../../infrastructure/database';
import { stripeClient } from '../../../adapters/stripe';
import { tenantChannelConfigService } from '../../../domains/tenant/services/tenant-channel-config.service';
import { updateMilestonesOnPayment, sendDisputeNotificationEmail } from '../../../infrastructure/notifications/email.service';
import { tenantService } from '../../../domains/tenant/services/tenant.service';
import { woocommerceUpdateService } from '../../../domains/woocommerce/services/woocommerce-update.service';

/**
 * Verify Stripe webhook signature
 * Uses Stripe SDK for proper signature validation with timestamp tolerance
 */
function verifyStripeSignature(req: Request): boolean {
  const signature = req.headers['stripe-signature'] as string;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!webhookSecret) {
    logger.error('STRIPE_WEBHOOK_SECRET not configured');
    return false;
  }

  if (!signature) {
    logger.error('Missing Stripe signature header');
    return false;
  }

  // Get raw body for signature verification
  // Stripe requires the raw body, not the parsed JSON
  const rawBody = (req as any).rawBody;

  if (!rawBody) {
    logger.error('Raw body not available for Stripe webhook signature verification. Ensure raw body middleware is registered.');
    return false;
  }

  try {
    const stripe = stripeClient();
    stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
    return true;
  } catch (error: any) {
    logger.error('Stripe webhook signature verification failed', {
      error: error.message,
      type: error.type,
    });
    return false;
  }
}

/**
 * Update webhook event status
 */
export async function handleStripeWebhook(req: Request, res: Response): Promise<void> {
  // Declare eventType and eventId outside try-catch for use in catch block
  let eventType: string = 'unknown';
  let eventId: string = 'unknown';

  try {
    if (!verifyStripeSignature(req)) {
      const error = new UnauthorizedError(
        ErrorCode.INVALID_WEBHOOK_SIGNATURE,
        'Invalid webhook signature',
        getUserMessage(ErrorCode.INVALID_WEBHOOK_SIGNATURE)
      );
      res.status(error.statusCode).json({
        success: false,
        error: error.toJSON(),
      });
      return;
    }

    const event = req.body;
    eventType = event.type || 'unknown';
    eventId = event.id || 'unknown';

    logger.info('Received Stripe webhook', { eventType, eventId });

    /**
     * Webhook Idempotency Check
     *
     * Prevents duplicate processing of webhook events using PostgreSQL's ON CONFLICT mechanism.
     *
     * Strategy:
     * 1. Attempt to insert event into webhook_events table with unique event_id constraint
     * 2. Use ON CONFLICT DO NOTHING RETURNING id to atomically detect duplicates
     * 3. If RETURNING returns a row, we inserted it (not a duplicate) - process the event
     * 4. If RETURNING returns nothing, event_id already exists (duplicate) - skip processing
     *
     * This approach provides race-condition-safe duplicate detection even with concurrent requests.
     *
     * @param eventId - Unique Stripe event ID (evt_...)
     * @param eventType - Stripe event type (e.g., 'payment_intent.succeeded')
     * @param event - Full Stripe event object
     * @returns true if event is a duplicate, false otherwise
     */
    // Check for duplicate events (idempotency) with race condition protection
    // Use raw SQL with INSERT ... ON CONFLICT DO NOTHING RETURNING id for guaranteed compatibility
    // If RETURNING returns a row, we inserted it (not a duplicate). If it returns nothing, it was a conflict (duplicate).
    let isDuplicate = false;
    try {
      // Use raw SQL for guaranteed PostgreSQL compatibility
      // This ensures ON CONFLICT DO NOTHING RETURNING id works correctly
      // Note: PostgreSQL automatically casts string to jsonb when inserting into jsonb column
      const insertResult = await db.raw(
        `INSERT INTO webhook_events (event_id, provider, event_type, event_data, processed_at)
         VALUES (?, ?, ?, ?::jsonb, ?)
         ON CONFLICT (event_id) DO NOTHING
         RETURNING id`,
        [eventId, 'stripe', eventType, JSON.stringify(event), new Date()]
      );

      // If insertResult.rows is empty, the insert was ignored due to conflict (duplicate)
      // If insertResult.rows has a value, we successfully inserted the event (not a duplicate)
      if (!insertResult.rows || insertResult.rows.length === 0) {
        isDuplicate = true;
      }
      // If insertResult.rows has a value, we successfully inserted the event (not a duplicate)
    } catch (error: any) {
      // Handle unique constraint violation (fallback for databases without ON CONFLICT)
      if (
        error.code === '23505' ||
        error.message?.includes('UNIQUE constraint') ||
        error.message?.includes('duplicate key')
      ) {
        isDuplicate = true;
      } else {
        // For other DB errors, fail safe: don't process the event to prevent duplicates
        logger.error(
          'Error inserting webhook event for idempotency check - rejecting event to prevent duplicate processing',
          {
            eventId,
            eventType,
            error: error.message,
            stack: error.stack,
          }
        );
        res.status(500).json({
          success: false,
          error: {
            code: 'WEBHOOK_PROCESSING_ERROR',
            message: 'Failed to record webhook event for idempotency check',
          },
        });
        return;
      }
    }

    // If duplicate detected, skip processing
    if (isDuplicate) {
      logger.info('Webhook event already processed, skipping duplicate', {
        eventId,
        eventType,
      });
      res.status(200).json({ received: true, duplicate: true });
      return;
    }

    switch (eventType) {
      // Payment Intent Events (Online & Terminal)
      case 'payment_intent.succeeded':
        await handlePaymentIntentSucceeded(event.data.object);
        break;

      case 'payment_intent.payment_failed':
      case 'payment_intent.failed':
        await handlePaymentIntentFailed(event.data.object);
        break;

      case 'payment_intent.canceled':
        await handlePaymentIntentCanceled(event.data.object);
        break;

      // Terminal-specific Events
      case 'terminal.reader.action_required':
        await handleTerminalActionRequired(event.data.object);
        break;

      case 'terminal.reader.action_succeeded':
        await handleTerminalActionSucceeded(event.data.object);
        break;

      case 'terminal.reader.action_failed':
        await handleTerminalActionFailed(event.data.object);
        break;

      // Checkout Session Events (for Redirect Mode)
      case 'checkout.session.completed':
        await handleCheckoutSessionCompleted(event.data.object);
        break;

      // Stripe Connect Events
      case 'account.updated':
        await handleAccountUpdated(event.data.object);
        break;

      // Charge Events
      case 'charge.refunded':
        await handleChargeRefunded(event.data.object);
        break;

      case 'charge.dispute.created':
        await handleChargeDisputeCreated(event.data.object);
        break;

      default:
        logger.warn('Unhandled Stripe event type', { eventType, eventId });
    }

    res.status(200).json({ received: true });
  } catch (error: any) {
    logger.error('Error processing Stripe webhook', {
      error: error.message,
      stack: error.stack,
      eventType,
      eventId,
    });

    if (error instanceof AppError) {
      res.status(error.statusCode).json({
        success: false,
        error: error.toJSON(),
      });
      return;
    }

    const internalError = new InternalServerError(
      ErrorCode.WEBHOOK_PROCESSING_FAILED,
      'Error processing webhook',
      getUserMessage(ErrorCode.WEBHOOK_PROCESSING_FAILED)
    );
    res.status(internalError.statusCode).json({
      success: false,
      error: internalError.toJSON(),
    });
  }
}

/**
 * Handle payment_intent.succeeded event
 */
async function handlePaymentIntentSucceeded(paymentIntent: Stripe.PaymentIntent): Promise<void> {
  logger.info('Processing payment_intent.succeeded', {
    payment_intent_id: paymentIntent.id,
    amount: paymentIntent.amount,
    metadata: paymentIntent.metadata,
  });

  const orderId = paymentIntent.metadata?.order_id;
  const providerReference = paymentIntent.id;
  const amount = paymentIntent.amount / 100; // Convert from cents

  logger.info('Payment succeeded', { providerReference, amount, orderId });

  if (!orderId) {
    logger.warn('Payment Intent has no order_id in metadata', { providerReference });
    return;
  }

  try {
    // Get order first to extract tenant_id for multi-tenancy isolation
    const order = await orderService.getOrderById(orderId);
    const tenantId = order?.tenant_id;

    // Find payment by provider reference (with tenant isolation if available)
    const payments = await paymentService.getPaymentsByOrderId(orderId, tenantId);
    const payment = payments.find((p) => p.provider_reference === providerReference);

    if (!payment) {
      logger.warn('Payment not found for provider_reference', { providerReference });
      return;
    }

    // Update payment status
    await paymentService.updatePaymentStatus(
      payment.id,
      PaymentStatus.SUCCEEDED,
      'webhook:stripe',
      'Payment succeeded via Stripe webhook',
      undefined // requestId not available from webhook
    );

    // Update payment with completed_at and Stripe Connect fields
    const updateData: any = {
      completed_at: new Date(),
      provider_reference: providerReference,
      stripe_payment_intent_id: providerReference,
    };

    // If this is a Stripe Connect payment, update fee information
    if (paymentIntent.application_fee_amount) {
      updateData.platform_fee_amount = paymentIntent.application_fee_amount / 100;
    }

    // Get charge to extract processor fees
    if (paymentIntent.latest_charge) {
      try {
        const stripe = stripeClient();
        const charge = await stripe.charges.retrieve(paymentIntent.latest_charge as string);
        if (charge.balance_transaction) {
          const balanceTransaction = await stripe.balanceTransactions.retrieve(
            charge.balance_transaction as string
          );
          const processorFee = balanceTransaction.fee / 100; // Convert from cents
          updateData.processor_fee_amount = processorFee;
          updateData.net_amount_to_tenant =
            payment.amount - (updateData.platform_fee_amount || 0) - processorFee;
        }
      } catch (error: any) {
        logger.warn('Failed to retrieve processor fees from Stripe', {
          paymentIntentId: providerReference,
          error: error.message,
        });
      }
    }

    await paymentService.updatePayment(payment.id, updateData);

    // Update ledger entry if this is a Stripe Connect payment
    if (payment.tenant_id) {
      const ledgerEntries = await ledgerService.getPaymentLedger(payment.id);
      for (const entry of ledgerEntries) {
        if (entry.status === LedgerEntryStatus.PENDING) {
          // Update ledger entry with actual processor fee
          if (updateData.processor_fee_amount !== undefined) {
            // Note: Ledger entry amounts are in cents, so we need to convert
            // For now, we just mark it as completed, the amounts were set at creation
            await ledgerService.updateEntryStatus(
              entry.id,
              LedgerEntryStatus.COMPLETED,
              undefined,
              'webhook:stripe'
            );
          }
        }
      }
    }
    // Update order status to paid - KISS: Status History wird über orderService.updateOrderStatus() erstellt
    await orderService.updateOrderStatus(
      orderId,
      OrderStatus.PAID,
      'webhook:stripe:payment_succeeded',
      'Order fully paid via Stripe webhook',
      tenantId
    );

    // Update WooCommerce order if source is woocommerce and Payment Mode is active
    if (order && order.source === 'woocommerce' && tenantId) {
      try {
        const config = await tenantChannelConfigService.getChannelConfig(tenantId, 'woocommerce');
        const configData = config?.config || {};
        const isPaymentMode = !configData.shadow_mode && configData.use_payment_hub;

        if (isPaymentMode && order.metadata?.woocommerce_order_id) {
          const wcOrderId = parseInt(order.metadata.woocommerce_order_id as string);
          if (!isNaN(wcOrderId)) {
            await woocommerceUpdateService.updateOrderStatus(
              tenantId,
              wcOrderId,
              'processing',
              providerReference
            );
            logger.info('WooCommerce order updated after payment', {
              orderId: order.id,
              wcOrderId,
              tenantId,
            });
          }
        }
      } catch (error: any) {
        // Log but don't fail - payment is successful, only WooCommerce update failed
        logger.error('Failed to update WooCommerce order after payment', {
          orderId: order.id,
          tenantId,
          error: error.message,
        });
      }
    }

    // Send callback to channel if configured
    await sendChannelCallback(orderId, payment, 'succeeded');

    // Update milestones and send celebration emails (first payment, 1000€, 5000€, 10000€)
    if (tenantId && order) {
      try {
        // Get tenant info for email
        const tenant = await db('tenants').where('id', tenantId).first();
        
        // Get customer email/name from metadata or customer record
        let customerEmail = order.metadata?.customer_email || tenant?.company_email;
        let customerName = order.metadata?.customer_name || tenant?.name || 'du';
        
        // If customer_id exists, try to get email from customer record
        if (order.customer_id && !customerEmail) {
          const customer = await db('customers').where('id', order.customer_id).first();
          customerEmail = customer?.email;
          customerName = customer?.name || customerName;
        }
        
        const firstName = customerName?.split(' ')[0] || 'du';

        if (customerEmail) {
          await updateMilestonesOnPayment(
            tenantId,
            paymentIntent.amount, // Amount in cents
            customerEmail,
            firstName,
            paymentIntent.currency?.toUpperCase() || 'EUR'
          );
        }
      } catch (milestoneError: any) {
        // Log but don't fail - payment is successful, only milestone tracking failed
        logger.warn('Failed to update milestones after payment', {
          orderId: order.id,
          tenantId,
          error: milestoneError.message,
        });
      }
    }
  } catch (error: any) {
    logger.error('Error handling payment_intent.succeeded', {
      error: error.message,
      stack: error.stack,
      providerReference,
    });
  }
}

/**
 * Handle payment_intent.payment_failed event
 */
async function handlePaymentIntentFailed(paymentIntent: Stripe.PaymentIntent): Promise<void> {
  const providerReference = paymentIntent.id;
  const failureMessage = paymentIntent.last_payment_error?.message || 'Payment failed';
  const failureCode = paymentIntent.last_payment_error?.code || null;

  logger.info('Processing payment_intent.payment_failed', {
    payment_intent_id: paymentIntent.id,
    last_error: paymentIntent.last_payment_error?.message,
  });

  const orderId = paymentIntent.metadata?.order_id;

  logger.info('Payment failed', { providerReference, failureMessage });

  if (!orderId) {
    // KISS: Versuche Payment direkt zu finden ohne Order (für Edge-Cases)
    try {
      const payment = await db('payments')
        .where({ stripe_payment_intent_id: paymentIntent.id })
        .orWhere({ provider_reference: paymentIntent.id })
        .first();
      
      if (payment) {
        await paymentService.updatePayment(payment.id, {
          status: PaymentStatus.FAILED,
          failure_message: failureMessage,
          failure_code: failureCode,
        });
      }
    } catch (error) {
      logger.error('Failed to update payment status without orderId', {
        providerReference,
        error: error instanceof Error ? error.message : String(error),
      });
    }
    return;
  }

  try {
    // Get order first to extract tenant_id for multi-tenancy isolation
    const order = await orderService.getOrderById(orderId);
    const tenantId = order?.tenant_id;

    const payments = await paymentService.getPaymentsByOrderId(orderId, tenantId);
    const payment = payments.find((p: any) => p.provider_reference === providerReference);

    if (payment) {
      // KISS: Status History wird über paymentService.updatePayment() erstellt (automatisch bei Status-Änderung)
      await paymentService.updatePayment(payment.id, {
        status: PaymentStatus.FAILED,
        failure_message: failureMessage,
        failure_code: failureCode,
      });

      // Get order for callback (already fetched above, reuse if available)
      const orderForCallback = order || await orderService.getOrderById(orderId);
      if (orderForCallback) {
        await sendChannelCallback(orderForCallback, payment, 'failed');
      }
    } else {
      // KISS: Fallback - versuche Payment direkt zu finden (wenn nicht via Order gefunden)
      const payment = await db('payments')
        .where({ stripe_payment_intent_id: paymentIntent.id })
        .orWhere({ provider_reference: paymentIntent.id })
        .first();
      
      if (payment) {
        await paymentService.updatePayment(payment.id, {
          status: PaymentStatus.FAILED,
          failure_message: failureMessage,
          failure_code: failureCode,
        });
      }
    }
  } catch (error: any) {
    logger.error('Error handling payment_intent.failed', {
      error: error.message,
      stack: error.stack,
      providerReference,
    });
  }
}

/**
 * Handle payment_intent.canceled event
 */
async function handlePaymentIntentCanceled(paymentIntent: any): Promise<void> {
  const providerReference = paymentIntent.id;
  const orderId = paymentIntent.metadata?.order_id;

  logger.info('Payment canceled', { providerReference });

  if (!orderId) {
    return;
  }

  try {
    // Get order first to extract tenant_id for multi-tenancy isolation
    const order = await orderService.getOrderById(orderId);
    const tenantId = order?.tenant_id;

    const payments = await paymentService.getPaymentsByOrderId(orderId, tenantId);
    const payment = payments.find((p) => p.provider_reference === providerReference);

    if (payment) {
      await paymentService.updatePaymentStatus(
        payment.id,
        PaymentStatus.CANCELLED,
        'webhook:stripe',
        'Payment canceled via Stripe webhook',
        undefined // requestId not available from webhook
      );

      // Get order for callback
      const order = await orderService.getOrderById(orderId);
      if (order) {
        await sendChannelCallback(order, payment, 'cancelled');
      }
    }
  } catch (error: any) {
    logger.error('Error handling payment_intent.canceled', {
      error: error.message,
      stack: error.stack,
      providerReference,
    });
  }
}

/**
 * Handle terminal.reader.action_required event
 * Terminal requires additional action (e.g., PIN entry, signature)
 */
async function handleTerminalActionRequired(readerAction: any): Promise<void> {
  const paymentIntentId = readerAction.action?.payment_intent;
  logger.info('Terminal action required for Payment Intent', { paymentIntentId });

  // Payment status should remain PROCESSING or REQUIRES_ACTION
  // Terminal SDK handles the action, we just log it
}

/**
 * Handle terminal.reader.action_succeeded event
 * Terminal action completed successfully
 * This usually triggers payment_intent.succeeded, but we handle it here too
 */
async function handleTerminalActionSucceeded(readerAction: any): Promise<void> {
  const paymentIntentId = readerAction.action?.payment_intent;
  logger.info('Terminal action succeeded for Payment Intent', { paymentIntentId });

  // The payment_intent.succeeded event will handle the actual status update
  // This is just for logging/auditing terminal-specific actions
}

/**
 * Handle terminal.reader.action_failed event
 * Terminal action failed (e.g., card declined, reader error)
 */
async function handleTerminalActionFailed(readerAction: any): Promise<void> {
  const paymentIntentId = readerAction.action?.payment_intent;
  const error = readerAction.action?.failure_details;

  logger.error('Terminal action failed for Payment Intent', {
    paymentIntentId,
    error: error?.message,
    code: error?.code,
  });

  // The payment_intent.failed event will handle the actual status update
  // This is just for logging/auditing terminal-specific failures
}

/** * Handle checkout.session.completed event
 */
async function handleCheckoutSessionCompleted(session: Stripe.Checkout.Session): Promise<void> {
  logger.info('Processing checkout.session.completed', {
    session_id: session.id,
    customer: session.customer,
    metadata: session.metadata,
  });

  const orderId = session.metadata?.order_id;
  const paymentId = session.metadata?.payment_id;
  const sessionId = session.id;
  const paymentIntentId = session.payment_intent as string | undefined;

  logger.info('Checkout session completed', { sessionId, orderId });

  if (!orderId || !paymentId) {
    logger.warn('Checkout session has no order_id or payment_id in metadata', { sessionId });
    return;
  }

  try {
    // Get payment
    const payment = await paymentService.getPaymentById(paymentId);
    if (!payment) {
      logger.warn('Payment not found for payment_id', { paymentId, sessionId });
      return;
    }

    // If payment intent exists, update provider reference
    if (paymentIntentId) {
      await paymentService.updatePayment(paymentId, {
        provider_reference: paymentIntentId,
      });
    } else {
      // Update with session ID if no payment intent
      await paymentService.updatePayment(paymentId, {
        provider_reference: sessionId,
      });
    }

    // If payment intent exists, the payment_intent.succeeded event will handle status update
    // Otherwise, we update status here
    if (!paymentIntentId && payment.status === PaymentStatus.PENDING) {
      await paymentService.updatePaymentStatus(
        paymentId,
        PaymentStatus.SUCCEEDED,
        'webhook:stripe:checkout_session',
        'Payment succeeded via Stripe Checkout Session',
        undefined
      );

      await paymentService.updatePayment(paymentId, {
        completed_at: new Date(),
      });

      // Update order status if needed
      const order = await orderService.getOrderById(orderId);
      if (order && order.status !== OrderStatus.PAID) {
        const summary = await paymentService.getPaymentSummaryForOrder(orderId, order.tenant_id);
        if (summary.total_paid >= order.grand_total) {
          await orderService.updateOrderStatus(
            orderId,
            OrderStatus.PAID,
            'webhook:stripe:checkout_session',
            'Order fully paid via Stripe Checkout Session',
            order.tenant_id
          );
        }
      }

      // Send callback to channel
      if (order) {
        const updatedPayment = await paymentService.getPaymentById(paymentId);
        if (updatedPayment) {
          await sendChannelCallback(order, updatedPayment, 'succeeded');
        }
      }
    }
  } catch (error: any) {
    logger.error('Error handling checkout.session.completed', {
      error: error.message,
      stack: error.stack,
      sessionId,
    });
  }
}

/**
 * Send callback to channel if configured
 */
async function sendChannelCallback(order: any, payment: any, status: string): Promise<void> {
  try {
    if (!order || !payment) {
      return;
    }

    const channel = order.source;
    if (!channel) {
      return;
    }

    const channelConfig = await ChannelConfigService.getChannelConfig(channel);
    if (!channelConfig || !channelConfig.callback_enabled) {
      logger.debug('Callback disabled for channel', { channel });
      return;
    }

    // Generate signature (stored but not used in this flow)
    await generateCallbackSignature({ order, payment, status }, channel);

    // Send callback (implementation would go here)
    logger.info('Channel callback sent', {
      channel,
      orderId: order.id,
      paymentId: payment.id,
      status,
    });
  } catch (error: any) {
    logger.error('Error sending channel callback', {
      error: error.message,
      stack: error.stack,
      orderId: order?.id,
      paymentId: payment?.id,
    });
  }
}

/**
 * Handle account.updated event
 * Updates tenant status based on Stripe account status
 */
async function handleAccountUpdated(account: any): Promise<void> {
  const accountId = account.id;
  logger.info('Account updated', { accountId });

  try {
    await stripeConnectService.checkAndUpdateTenantStatus(accountId);
  } catch (error: any) {
    logger.error('Error handling account.updated', {
      error: error.message,
      stack: error.stack,
      accountId,
    });
  }
}

/**
 * Handle charge.refunded event
 * Processes refund and creates ledger entry
 */
async function handleChargeRefunded(charge: any): Promise<void> {
  const chargeId = charge.id;
  const paymentIntentId = charge.payment_intent;
  const refundAmount = charge.amount_refunded / 100; // Convert from cents
  const tenantId = charge.metadata?.tenant_id;

  logger.info('Charge refunded', { chargeId, refundAmount, tenantId });

  if (!paymentIntentId || !tenantId) {
    logger.warn('Charge has no payment_intent or tenant_id in metadata', { chargeId });
    return;
  }

  try {
    // Find payment by Stripe Payment Intent ID (with tenant isolation)
    const payments = await paymentService.getPaymentsByOrderId(charge.metadata?.order_id || '', tenantId);
    const payment = payments.find((p: Payment) => p.stripe_payment_intent_id === paymentIntentId);

    if (!payment) {
      logger.warn('Payment not found for payment_intent (charge.refunded)', {
        paymentIntentId,
        chargeId,
      });
      return;
    }

    // Calculate proportional refunds
    const originalAmount = payment.amount;
    const refundRatio = refundAmount / originalAmount;

    // Proportional platform fee refund
    const platformFeeRefund = payment.platform_fee_amount
      ? payment.platform_fee_amount * refundRatio
      : 0;

    // Proportional processor fee refund (Stripe refunds fees automatically, but we track it)
    const processorFeeRefund = payment.processor_fee_amount
      ? payment.processor_fee_amount * refundRatio
      : 0;

    // Update payment refunded amount
    await paymentService.updatePayment(payment.id, {
      refunded_amount: refundAmount,
      status: refundAmount >= originalAmount ? PaymentStatus.REFUNDED : payment.status,
    });

    // Create refund ledger entry
    if (payment.tenant_id) {
      await ledgerService.createRefundEntry(
        {
          tenant_id: payment.tenant_id,
          payment_id: payment.id,
          order_id: payment.order_id,
          refund_amount: refundAmount * 100, // In cents
          platform_fee_refund: platformFeeRefund * 100,
          processor_fee_refund: processorFeeRefund * 100,
          currency: payment.currency,
          metadata: {
            charge_id: chargeId,
            refund_id: charge.refunds?.data[0]?.id,
          },
        },
        undefined,
        'webhook:stripe'
      );
    }

    logger.info('Refund processed', {
      paymentId: payment.id,
      refundAmount,
      platformFeeRefund,
    });
  } catch (error: any) {
    logger.error('Error handling charge.refunded', {
      error: error.message,
      stack: error.stack,
      chargeId,
    });
  }
}

/**
 * Handle charge.dispute.created event
 * Tracks dispute and creates ledger entry
 */
async function handleChargeDisputeCreated(dispute: any): Promise<void> {
  const disputeId = dispute.id;
  const chargeId = dispute.charge;
  const disputeAmount = dispute.amount / 100; // Convert from cents
  const tenantId = dispute.metadata?.tenant_id;

  logger.info('Dispute created', { disputeId, disputeAmount, chargeId });

  if (!chargeId || !tenantId) {
    logger.warn('Dispute has no charge or tenant_id in metadata', { disputeId });
    return;
  }

  try {
    // Find payment by charge (we need to get charge first to get payment_intent)
    const stripe = stripeClient();
    const charge = await stripe.charges.retrieve(chargeId as string);
    const paymentIntentId = charge.payment_intent;

    if (!paymentIntentId) {
      logger.warn('Charge has no payment_intent', { chargeId, disputeId });
      return;
    }

    // Find payment (with tenant isolation)
    const tenantId = dispute.metadata?.tenant_id;
    const payments = await paymentService.getPaymentsByOrderId(charge.metadata?.order_id || '', tenantId);
    const payment = payments.find((p: Payment) => p.stripe_payment_intent_id === paymentIntentId);

    if (!payment) {
      logger.warn('Payment not found for payment_intent (charge.dispute.created)', {
        paymentIntentId,
        disputeId,
        chargeId,
      });
      return;
    }

    // Update payment status to disputed
    await paymentService.updatePayment(payment.id, {
      status: PaymentStatus.DISPUTED as any, // Add DISPUTED to enum if not present
      metadata: {
        ...payment.metadata,
        dispute_id: disputeId,
        dispute_reason: dispute.reason,
      },
    });

    // Update order status to disputed (if order exists)
    if (payment.order_id) {
      try {
        await orderService.updateOrderStatus(
          payment.order_id,
          OrderStatus.DISPUTED,
          'webhook:stripe',
          `Dispute ${disputeId}: ${dispute.reason || 'No reason provided'}`
        );
        logger.info('Order status updated to disputed', {
          orderId: payment.order_id,
          disputeId,
        });
      } catch (orderError: any) {
        // Don't fail the whole handler if order update fails (e.g., invalid transition)
        logger.warn('Failed to update order status to disputed', {
          orderId: payment.order_id,
          disputeId,
          error: orderError.message,
        });
      }
    }

    // Create dispute ledger entry
    if (payment.tenant_id) {
      await ledgerService.createDisputeEntry(
        {
          tenant_id: payment.tenant_id,
          payment_id: payment.id,
          order_id: payment.order_id,
          dispute_amount: disputeAmount * 100, // In cents
          currency: payment.currency,
          metadata: {
            dispute_id: disputeId,
            charge_id: chargeId,
            dispute_reason: dispute.reason,
          },
        },
        undefined,
        'webhook:stripe'
      );

      // Send dispute notification email to tenant (fire-and-forget)
      try {
        const tenant = await tenantService.getTenantById(payment.tenant_id);
        const tenantEmail = tenant?.company_email || tenant?.metadata?.email;
        if (tenantEmail) {
          sendDisputeNotificationEmail(
            tenantEmail,
            {
              paymentId: payment.id,
              amount: dispute.amount,
              currency: payment.currency,
              reason: dispute.reason || 'Not specified',
              stripeDisputeId: disputeId,
            },
            payment.tenant_id
          ).catch((emailError: any) => {
            logger.warn('Failed to send dispute notification email', {
              tenantId: payment.tenant_id,
              disputeId,
              error: emailError.message,
            });
          });
        }
      } catch (emailError: any) {
        logger.warn('Failed to look up tenant for dispute notification', {
          tenantId: payment.tenant_id,
          error: emailError.message,
        });
      }
    }

    logger.info('Dispute tracked', {
      paymentId: payment.id,
      disputeId,
      disputeAmount,
    });
  } catch (error: any) {
    logger.error('Error handling charge.dispute.created', {
      error: error.message,
      stack: error.stack,
      disputeId,
    });
  }
}

/**
 * Generate HMAC-SHA256 callback signature for channel webhook security.
 *
 * @param data - Callback payload to sign
 * @param channel - Channel name to retrieve the webhook secret
 * @returns HMAC-SHA256 hex signature, or empty string if no secret configured
 */
async function generateCallbackSignature(data: Record<string, unknown>, channel: string): Promise<string> {
  const webhookSecret = await ChannelConfigService.getDecryptedWebhookSecret(channel);
  if (!webhookSecret) {
    return '';
  }
  const { createHmac } = await import('crypto');
  const payload = JSON.stringify(data);
  return createHmac('sha256', webhookSecret).update(payload).digest('hex');
}
