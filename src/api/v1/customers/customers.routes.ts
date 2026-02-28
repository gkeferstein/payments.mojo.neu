/**
 * Customer Routes
 * Defines routes for customer endpoints
 */

import { Router, Request, Response } from 'express';
import { customersController } from './customers.controller';
import { authenticate } from '../../middleware';

const router: Router = Router();

// All routes require authentication (supports both Clerk JWT and API keys)
router.use(authenticate);

// GET /api/v1/customers - List all customers for tenant
router.get('/', (req: Request, res: Response) => customersController.listCustomers(req, res));

// POST /api/v1/customers - Create a new customer
router.post('/', (req: Request, res: Response) => customersController.createCustomer(req, res));

// GET /api/v1/customers/:id - Get customer by ID
router.get('/:id', (req: Request, res: Response) => customersController.getCustomerById(req, res));

// PUT /api/v1/customers/:id - Update customer
router.put('/:id', (req: Request, res: Response) => customersController.updateCustomer(req, res));

// GET /api/v1/customers/:id/orders - Get customer's orders
router.get('/:id/orders', (req: Request, res: Response) => customersController.getCustomerOrders(req, res));

export default router;

