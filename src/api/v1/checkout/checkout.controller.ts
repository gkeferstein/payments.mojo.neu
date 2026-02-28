/**
 * Checkout Controller
 * Handles HTTP requests for the checkout flow.
 */

import { Request, Response } from 'express';
import { checkoutService } from '../../../domains/checkout/services/checkout.service';
import { logger } from '../../../infrastructure/logging/logger';

/**
 * Create a new checkout session
 * POST /api/v1/checkout
 */
export async function createCheckout(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = (req as any).tenantId;
    const result = await checkoutService.createCheckout(req.body, tenantId);

    res.status(201).json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    logger.error('Checkout creation failed', {
      error: error.message,
      tenantId: (req as any).tenantId,
    });

    const statusCode = error.message?.includes('not found') ? 404 : 500;
    res.status(statusCode).json({
      success: false,
      error: {
        code: 'CHECKOUT_CREATION_FAILED',
        message: error.message || 'Failed to create checkout',
      },
    });
  }
}

/**
 * Get checkout status
 * GET /api/v1/checkout/:id/status
 */
export async function getCheckoutStatus(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = (req as any).tenantId;
    const result = await checkoutService.getCheckoutStatus(req.params.id, tenantId);

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    logger.error('Checkout status lookup failed', {
      checkoutId: req.params.id,
      error: error.message,
    });

    const statusCode = error.message?.includes('not found') ? 404 : 500;
    res.status(statusCode).json({
      success: false,
      error: {
        code: 'CHECKOUT_NOT_FOUND',
        message: error.message || 'Checkout not found',
      },
    });
  }
}
