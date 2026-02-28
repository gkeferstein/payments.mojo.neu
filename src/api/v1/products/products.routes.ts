/**
 * Products Routes
 * Defines routes for product endpoints
 */

import { Router } from 'express';
import { productsController } from './products.controller';
import { authenticate } from '../../middleware';

const router: Router = Router();

// All routes require authentication (supports both Clerk JWT and API keys)
router.use(authenticate);

// List products
router.get('/', (req, res) => productsController.listProducts(req, res));

// Get product by ID (with entitlements)
router.get('/:id', (req, res) => productsController.getProductById(req, res));

// Create product
router.post('/', (req, res) => productsController.createProduct(req, res));

// Update product
router.put('/:id', (req, res) => productsController.updateProduct(req, res));

// Delete product (archive)
router.delete('/:id', (req, res) => productsController.deleteProduct(req, res));

// Activate product
router.post('/:id/activate', (req, res) => productsController.activateProduct(req, res));

// Stripe sync
router.post('/:id/sync-stripe', (req, res) => productsController.syncToStripe(req, res));
router.get('/:id/sync-status', (req, res) => productsController.getSyncStatus(req, res));

// Get product entitlements
router.get('/:id/entitlements', (req, res) => productsController.getProductEntitlements(req, res));

// Set/replace product entitlements
router.put('/:id/entitlements', (req, res) => productsController.setProductEntitlements(req, res));

export default router;
