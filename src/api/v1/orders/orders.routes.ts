/**
 * Order Routes
 * Defines routes for order endpoints with input validation
 */

import { Router, Request, Response } from 'express';
import { ordersController } from './orders.controller';
import { ordersWithPaymentController } from './orders-with-payment.controller';
import { authenticate } from '../../middleware';
import { validateBody, validateParams } from '../../middleware/validation.middleware';
import {
  createOrderSchema,
  updateOrderStatusSchema,
  orderIdParamSchema,
  orderSourceParamsSchema,
} from './orders.schemas';
import { createOrderWithPaymentIntentSchema } from './orders-with-payment.schemas';

const router: Router = Router();

// All routes require authentication (supports both Clerk JWT and API keys)
router.use(authenticate);

// GET /api/v1/orders - List all orders
import { logger } from '../../../infrastructure/logging/logger';

router.get('/', (req: Request, res: Response) => {
  // Debug logging to verify this route is called
  if (process.env.NODE_ENV === 'development') {
    logger.info('=== ORDERS ROUTE HANDLER CALLED ===', {
      originalUrl: req.originalUrl,
      path: req.path,
      baseUrl: req.baseUrl,
      url: req.url,
      method: req.method,
      tenantId: (req as any).tenantId,
    });
  }
  ordersController.listOrders(req, res);
});

// POST /api/v1/orders - Create a new order (with validation)
router.post(
  '/',
  validateBody(createOrderSchema),
  (req: Request, res: Response) => ordersController.createOrder(req, res)
);

// POST /api/v1/orders/with-payment-intent - Create order with payment intent (for mobile app)
router.post(
  '/with-payment-intent',
  authenticate,
  validateBody(createOrderWithPaymentIntentSchema),
  (req: Request, res: Response) => ordersWithPaymentController.createOrderWithPaymentIntent(req, res)
);

// GET /api/v1/orders/:id - Get order by ID (with UUID validation)
router.get(
  '/:id',
  validateParams(orderIdParamSchema),
  (req: Request, res: Response) => ordersController.getOrderById(req, res)
);

// PATCH /api/v1/orders/:id/status - Update order status (with validation)
router.patch(
  '/:id/status',
  validateParams(orderIdParamSchema),
  validateBody(updateOrderStatusSchema),
  (req: Request, res: Response) => ordersController.updateOrderStatus(req, res)
);

// GET /api/v1/orders/by-source/:source/:sourceOrderId - Get order by source (with validation)
router.get(
  '/by-source/:source/:sourceOrderId',
  validateParams(orderSourceParamsSchema),
  (req: Request, res: Response) => ordersController.getOrderBySource(req, res)
);

// GET /api/v1/orders/:id/history - Get order history (with UUID validation)
router.get(
  '/:id/history',
  validateParams(orderIdParamSchema),
  (req: Request, res: Response) => ordersController.getOrderHistory(req, res)
);

export default router;
