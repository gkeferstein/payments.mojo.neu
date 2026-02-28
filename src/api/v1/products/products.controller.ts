/**
 * Products Controller
 * Handles HTTP requests for product endpoints
 */

import { Request, Response } from 'express';
import { z } from 'zod';
import { logger } from '../../../infrastructure/logging/logger';
import { productService } from '../../../domains/product';
import {
  ProductStatus,
  ProductType,
  ProductTypeValues,
  ProductCategory,
  ProductCategoryValues,
  BillingInterval,
  BillingIntervalValues,
  ResourceType,
  ResourceTypeValues,
} from '../../../domains/product/models';

// Validation schemas
const createProductSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().optional(),
  sku: z.string().max(255).optional(),
  stripe_product_id: z.string().optional(),
  stripe_price_id: z.string().optional(),
  product_type: z.enum(ProductTypeValues as [string, ...string[]]).optional(),
  product_category: z.enum(ProductCategoryValues as [string, ...string[]]).optional(),
  billing_interval: z
    .enum(BillingIntervalValues as [string, ...string[]])
    .optional()
    .nullable(),
  price: z.number().min(0),
  currency: z.string().length(3).optional(),
  status: z.enum(['draft', 'active', 'archived']).optional(),
  metadata: z.record(z.any()).optional(),
});

const updateProductSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  description: z.string().optional(),
  sku: z.string().max(255).optional(),
  stripe_product_id: z.string().optional(),
  stripe_price_id: z.string().optional(),
  product_type: z.enum(ProductTypeValues as [string, ...string[]]).optional(),
  product_category: z.enum(ProductCategoryValues as [string, ...string[]]).optional(),
  billing_interval: z
    .enum(BillingIntervalValues as [string, ...string[]])
    .optional()
    .nullable(),
  price: z.number().min(0).optional(),
  currency: z.string().length(3).optional(),
  status: z.enum(['draft', 'active', 'archived']).optional(),
  metadata: z.record(z.any()).optional(),
});

const setEntitlementsSchema = z.object({
  entitlements: z.array(
    z.object({
      resource_type: z.enum(ResourceTypeValues as [string, ...string[]]),
      resource_id: z.string().min(1),
      duration_days: z.number().int().positive().optional().nullable(),
      quantity: z.number().int().positive().optional(),
    })
  ),
});

const listProductsSchema = z.object({
  status: z.enum(['draft', 'active', 'archived']).optional(),
  product_type: z.enum(ProductTypeValues as [string, ...string[]]).optional(),
  product_category: z.enum(ProductCategoryValues as [string, ...string[]]).optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

export class ProductsController {
  /**
   * GET /api/v1/products
   * List products for the current tenant
   */
  async listProducts(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = (req as any).tenantId;

      const validation = listProductsSchema.safeParse(req.query);
      if (!validation.success) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Invalid query parameters',
            code: 'VALIDATION_ERROR',
            details: validation.error.errors,
          },
        });
        return;
      }

      const options = validation.data;

      let products;
      if (tenantId) {
        products = await productService.listProductsForTenant(tenantId, {
          status: options.status as ProductStatus,
          product_type: options.product_type as ProductType,
          product_category: options.product_category as ProductCategory,
          limit: options.limit || 50,
          offset: options.offset || 0,
        });
      } else {
        products = await productService.listProducts({
          status: options.status as ProductStatus,
          product_type: options.product_type as ProductType,
          product_category: options.product_category as ProductCategory,
          limit: options.limit || 50,
          offset: options.offset || 0,
        });
      }

      res.status(200).json({
        success: true,
        data: products,
        meta: {
          limit: options.limit || 50,
          offset: options.offset || 0,
        },
      });
    } catch (error: any) {
      logger.error('Error listing products', {
        error: error.message,
        stack: error.stack,
      });
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to list products',
          code: 'INTERNAL_ERROR',
        },
      });
    }
  }

  /**
   * GET /api/v1/products/:id
   * Get product by ID with entitlements
   */
  async getProductById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const tenantId = (req as any).tenantId;

      if (!id) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Product ID is required',
            code: 'MISSING_PRODUCT_ID',
          },
        });
        return;
      }

      const product = await productService.getProductWithEntitlements(id);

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

      // Check tenant access (allow global products)
      if (tenantId && product.tenant_id !== null && product.tenant_id !== tenantId) {
        res.status(403).json({
          success: false,
          error: {
            message: 'Access denied',
            code: 'FORBIDDEN',
          },
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: product,
      });
    } catch (error: any) {
      logger.error('Error getting product by ID', {
        error: error.message,
        stack: error.stack,
        productId: req.params.id,
      });
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to get product',
          code: 'INTERNAL_ERROR',
        },
      });
    }
  }

  /**
   * POST /api/v1/products
   * Create a new product
   */
  async createProduct(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = (req as any).tenantId;

      const validation = createProductSchema.safeParse(req.body);
      if (!validation.success) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Invalid request body',
            code: 'VALIDATION_ERROR',
            details: validation.error.errors,
          },
        });
        return;
      }

      const input = validation.data;

      const product = await productService.createProduct({
        tenant_id: tenantId || null,
        name: input.name,
        description: input.description,
        sku: input.sku,
        stripe_product_id: input.stripe_product_id,
        stripe_price_id: input.stripe_price_id,
        product_type: input.product_type as ProductType,
        product_category: input.product_category as ProductCategory,
        billing_interval: input.billing_interval as BillingInterval,
        price: input.price,
        currency: input.currency,
        status: input.status as ProductStatus,
        metadata: input.metadata,
      });

      logger.info('Product created via API', {
        product_id: product.id,
        tenant_id: tenantId,
        name: product.name,
      });

      res.status(201).json({
        success: true,
        data: product,
      });
    } catch (error: any) {
      logger.error('Error creating product', {
        error: error.message,
        stack: error.stack,
      });

      if (error.message.includes('already exists')) {
        res.status(409).json({
          success: false,
          error: {
            message: error.message,
            code: 'DUPLICATE_SKU',
          },
        });
        return;
      }

      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to create product',
          code: 'INTERNAL_ERROR',
        },
      });
    }
  }

  /**
   * PUT /api/v1/products/:id
   * Update a product
   */
  async updateProduct(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const tenantId = (req as any).tenantId;

      if (!id) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Product ID is required',
            code: 'MISSING_PRODUCT_ID',
          },
        });
        return;
      }

      // Check if product exists and belongs to tenant
      const existing = await productService.getProductById(id);
      if (!existing) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Product not found',
            code: 'PRODUCT_NOT_FOUND',
          },
        });
        return;
      }

      if (tenantId && existing.tenant_id !== null && existing.tenant_id !== tenantId) {
        res.status(403).json({
          success: false,
          error: {
            message: 'Access denied',
            code: 'FORBIDDEN',
          },
        });
        return;
      }

      const validation = updateProductSchema.safeParse(req.body);
      if (!validation.success) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Invalid request body',
            code: 'VALIDATION_ERROR',
            details: validation.error.errors,
          },
        });
        return;
      }

      const input = validation.data;

      const product = await productService.updateProduct(id, {
        name: input.name,
        description: input.description,
        sku: input.sku,
        stripe_product_id: input.stripe_product_id,
        stripe_price_id: input.stripe_price_id,
        product_type: input.product_type as ProductType,
        product_category: input.product_category as ProductCategory,
        billing_interval: input.billing_interval as BillingInterval | null,
        price: input.price,
        currency: input.currency,
        status: input.status as ProductStatus,
        metadata: input.metadata,
      });

      logger.info('Product updated via API', {
        product_id: id,
        tenant_id: tenantId,
      });

      res.status(200).json({
        success: true,
        data: product,
      });
    } catch (error: any) {
      logger.error('Error updating product', {
        error: error.message,
        stack: error.stack,
        productId: req.params.id,
      });

      if (error.message.includes('already exists')) {
        res.status(409).json({
          success: false,
          error: {
            message: error.message,
            code: 'DUPLICATE_SKU',
          },
        });
        return;
      }

      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to update product',
          code: 'INTERNAL_ERROR',
        },
      });
    }
  }

  /**
   * DELETE /api/v1/products/:id
   * Archive a product (soft delete)
   */
  async deleteProduct(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const tenantId = (req as any).tenantId;

      if (!id) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Product ID is required',
            code: 'MISSING_PRODUCT_ID',
          },
        });
        return;
      }

      // Check if product exists and belongs to tenant
      const existing = await productService.getProductById(id);
      if (!existing) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Product not found',
            code: 'PRODUCT_NOT_FOUND',
          },
        });
        return;
      }

      if (tenantId && existing.tenant_id !== null && existing.tenant_id !== tenantId) {
        res.status(403).json({
          success: false,
          error: {
            message: 'Access denied',
            code: 'FORBIDDEN',
          },
        });
        return;
      }

      await productService.archiveProduct(id);

      logger.info('Product archived via API', {
        product_id: id,
        tenant_id: tenantId,
      });

      res.status(200).json({
        success: true,
        message: 'Product archived successfully',
      });
    } catch (error: any) {
      logger.error('Error deleting product', {
        error: error.message,
        stack: error.stack,
        productId: req.params.id,
      });
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to delete product',
          code: 'INTERNAL_ERROR',
        },
      });
    }
  }

  /**
   * POST /api/v1/products/:id/activate
   * Activate a product
   */
  async activateProduct(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      const product = await productService.activateProduct(id);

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

      res.status(200).json({
        success: true,
        data: product,
      });
    } catch (error: any) {
      logger.error('Error activating product', {
        error: error.message,
        stack: error.stack,
        productId: req.params.id,
      });
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to activate product',
          code: 'INTERNAL_ERROR',
        },
      });
    }
  }

  /**
   * GET /api/v1/products/:id/entitlements
   * Get entitlements for a product
   */
  async getProductEntitlements(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      const entitlements = await productService.getProductEntitlements(id);

      res.status(200).json({
        success: true,
        data: entitlements,
      });
    } catch (error: any) {
      logger.error('Error getting product entitlements', {
        error: error.message,
        stack: error.stack,
        productId: req.params.id,
      });
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to get product entitlements',
          code: 'INTERNAL_ERROR',
        },
      });
    }
  }

  /**
   * PUT /api/v1/products/:id/entitlements
   * Set/replace entitlements for a product
   */
  async setProductEntitlements(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const tenantId = (req as any).tenantId;

      // Check if product exists and belongs to tenant
      const existing = await productService.getProductById(id);
      if (!existing) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Product not found',
            code: 'PRODUCT_NOT_FOUND',
          },
        });
        return;
      }

      if (tenantId && existing.tenant_id !== null && existing.tenant_id !== tenantId) {
        res.status(403).json({
          success: false,
          error: {
            message: 'Access denied',
            code: 'FORBIDDEN',
          },
        });
        return;
      }

      const validation = setEntitlementsSchema.safeParse(req.body);
      if (!validation.success) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Invalid request body',
            code: 'VALIDATION_ERROR',
            details: validation.error.errors,
          },
        });
        return;
      }

      const entitlements = await productService.setProductEntitlements(
        id,
        validation.data.entitlements.map((e) => ({
          resource_type: e.resource_type as ResourceType,
          resource_id: e.resource_id,
          duration_days: e.duration_days,
          quantity: e.quantity,
        }))
      );

      logger.info('Product entitlements updated via API', {
        product_id: id,
        entitlement_count: entitlements.length,
      });

      res.status(200).json({
        success: true,
        data: entitlements,
      });
    } catch (error: any) {
      logger.error('Error setting product entitlements', {
        error: error.message,
        stack: error.stack,
        productId: req.params.id,
      });
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to set product entitlements',
          code: 'INTERNAL_ERROR',
        },
      });
    }
  }

  /**
   * POST /api/v1/products/:id/sync-stripe
   * Manually sync product to Stripe
   */
  async syncToStripe(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      if (!id) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Product ID is required',
            code: 'MISSING_PRODUCT_ID',
          },
        });
        return;
      }

      const result = await productService.syncProductToStripe(id);

      if (result.success) {
        res.status(200).json({
          success: true,
          data: {
            stripe_product_id: result.stripeProductId,
            stripe_price_id: result.stripePriceId,
          },
          message: 'Product successfully synced to Stripe',
        });
      } else {
        res.status(400).json({
          success: false,
          error: {
            message: result.error || 'Failed to sync to Stripe',
            code: 'STRIPE_SYNC_FAILED',
          },
        });
      }
    } catch (error: any) {
      logger.error('Error syncing product to Stripe', {
        error: error.message,
        stack: error.stack,
        productId: req.params.id,
      });
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to sync product to Stripe',
          code: 'INTERNAL_ERROR',
        },
      });
    }
  }

  /**
   * GET /api/v1/products/:id/sync-status
   * Get Stripe sync status for a product
   */
  async getSyncStatus(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      if (!id) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Product ID is required',
            code: 'MISSING_PRODUCT_ID',
          },
        });
        return;
      }

      const productWithStatus = await productService.getProductWithSyncStatus(id);

      if (!productWithStatus) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Product not found',
            code: 'PRODUCT_NOT_FOUND',
          },
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: {
          product_id: productWithStatus.id,
          stripe_product_id: productWithStatus.stripe_product_id,
          stripe_price_id: productWithStatus.stripe_price_id,
          stripe_sync_enabled: productService.isStripeSyncEnabled(),
          sync_status: productWithStatus.stripeSyncStatus,
        },
      });
    } catch (error: any) {
      logger.error('Error getting sync status', {
        error: error.message,
        stack: error.stack,
        productId: req.params.id,
      });
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to get sync status',
          code: 'INTERNAL_ERROR',
        },
      });
    }
  }
}

export const productsController = new ProductsController();
