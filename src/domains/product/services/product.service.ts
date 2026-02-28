/**
 * Product Service
 * Business logic for product management
 *
 * SSOT: payments.mojo is the Single Source of Truth for products.
 * Products are automatically synced to Stripe when created/updated.
 */

import { logger } from '../../../infrastructure/logging/logger';
import { productRepository, productEntitlementRepository } from '../repositories';
import {
  Product,
  CreateProductInput,
  UpdateProductInput,
  ProductFilterOptions,
  ProductStatus,
  ProductEntitlement,
  CreateProductEntitlementInput,
  UpdateProductEntitlementInput,
  ResourceType,
} from '../models';
import { stripeProductSyncService, StripeSyncStatus } from './stripe-product-sync.service';

export interface ProductWithEntitlements extends Product {
  entitlements: ProductEntitlement[];
}

export interface ProductWithSyncStatus extends ProductWithEntitlements {
  stripeSyncStatus: StripeSyncStatus;
}

export class ProductService {
  /**
   * Create a new product
   * Automatically syncs to Stripe if Stripe is configured
   */
  async createProduct(input: CreateProductInput, syncToStripe: boolean = true): Promise<Product> {
    logger.info('Creating product', { name: input.name, tenant_id: input.tenant_id });

    // Check for duplicate SKU if provided
    if (input.sku) {
      const existing = await productRepository.findBySku(input.sku, input.tenant_id || null);
      if (existing) {
        throw new Error(`Product with SKU "${input.sku}" already exists`);
      }
    }

    let product = await productRepository.create(input);
    logger.info('Product created', { id: product.id, name: product.name });

    // Sync to Stripe if enabled
    if (syncToStripe && stripeProductSyncService.isEnabled()) {
      const syncResult = await stripeProductSyncService.syncToStripe(product);
      if (syncResult.synced) {
        // Update local product with Stripe IDs
        product =
          (await productRepository.update(product.id, {
            stripe_product_id: syncResult.stripeProductId,
            stripe_price_id: syncResult.stripePriceId,
          })) || product;
        logger.info('Product synced to Stripe', {
          productId: product.id,
          stripeProductId: syncResult.stripeProductId,
          stripePriceId: syncResult.stripePriceId,
        });
      } else {
        logger.warn('Failed to sync product to Stripe', {
          productId: product.id,
          error: syncResult.error,
        });
      }
    }

    return product;
  }

  /**
   * Get product by ID
   */
  async getProductById(id: string): Promise<Product | null> {
    return productRepository.findById(id);
  }

  /**
   * Get product by ID with entitlements
   */
  async getProductWithEntitlements(id: string): Promise<ProductWithEntitlements | null> {
    const product = await productRepository.findById(id);
    if (!product) {
      return null;
    }

    const entitlements = await productEntitlementRepository.findByProductId(id);
    return { ...product, entitlements };
  }

  /**
   * Get product by SKU
   */
  async getProductBySku(sku: string, tenantId: string | null): Promise<Product | null> {
    return productRepository.findBySku(sku, tenantId);
  }

  /**
   * Get product by Stripe price ID
   */
  async getProductByStripePriceId(stripePriceId: string): Promise<Product | null> {
    return productRepository.findByStripePriceId(stripePriceId);
  }

  /**
   * List all products with filters
   */
  async listProducts(options: ProductFilterOptions = {}): Promise<Product[]> {
    return productRepository.findAll(options);
  }

  /**
   * List products for a tenant (including global products)
   */
  async listProductsForTenant(
    tenantId: string,
    options: Omit<ProductFilterOptions, 'tenant_id'> = {}
  ): Promise<Product[]> {
    return productRepository.findByTenant(tenantId, options);
  }

  /**
   * List active products for a tenant
   */
  async listActiveProductsForTenant(tenantId: string): Promise<Product[]> {
    return productRepository.findByTenant(tenantId, { status: ProductStatus.ACTIVE });
  }

  /**
   * Update a product
   * Automatically syncs changes to Stripe if Stripe is configured
   */
  async updateProduct(
    id: string,
    input: UpdateProductInput,
    syncToStripe: boolean = true
  ): Promise<Product | null> {
    logger.info('Updating product', { id, input });

    // Check for duplicate SKU if changing
    if (input.sku) {
      const product = await productRepository.findById(id);
      if (product) {
        const existing = await productRepository.findBySku(input.sku, product.tenant_id);
        if (existing && existing.id !== id) {
          throw new Error(`Product with SKU "${input.sku}" already exists`);
        }
      }
    }

    let updated = await productRepository.update(id, input);
    if (updated) {
      logger.info('Product updated', { id: updated.id });

      // Sync to Stripe if enabled and product has relevant changes
      if (syncToStripe && stripeProductSyncService.isEnabled()) {
        const needsSync =
          input.name !== undefined ||
          input.description !== undefined ||
          input.price !== undefined ||
          input.product_type !== undefined ||
          input.billing_interval !== undefined;

        if (needsSync) {
          const syncResult = await stripeProductSyncService.syncToStripe(updated);
          if (
            syncResult.synced &&
            (syncResult.stripeProductId !== updated.stripe_product_id ||
              syncResult.stripePriceId !== updated.stripe_price_id)
          ) {
            // Update local product with new Stripe IDs
            updated =
              (await productRepository.update(updated.id, {
                stripe_product_id: syncResult.stripeProductId,
                stripe_price_id: syncResult.stripePriceId,
              })) || updated;
          }
        }
      }
    }
    return updated;
  }

  /**
   * Activate a product
   * Also activates the product in Stripe if synced
   */
  async activateProduct(id: string): Promise<Product | null> {
    const product = await productRepository.updateStatus(id, ProductStatus.ACTIVE);

    if (product && product.stripe_product_id && stripeProductSyncService.isEnabled()) {
      await stripeProductSyncService.activateInStripe(product.stripe_product_id);
    }

    return product;
  }

  /**
   * Archive a product (soft delete)
   * Also archives the product in Stripe if synced
   */
  async archiveProduct(id: string): Promise<Product | null> {
    logger.info('Archiving product', { id });
    const product = await productRepository.updateStatus(id, ProductStatus.ARCHIVED);

    if (product && product.stripe_product_id && stripeProductSyncService.isEnabled()) {
      await stripeProductSyncService.archiveInStripe(product.stripe_product_id);
    }

    return product;
  }

  /**
   * Delete a product (hard delete)
   */
  async deleteProduct(id: string): Promise<boolean> {
    logger.warn('Hard deleting product', { id });
    return productRepository.hardDelete(id);
  }

  /**
   * Count products
   */
  async countProducts(options: ProductFilterOptions = {}): Promise<number> {
    return productRepository.count(options);
  }

  // === Stripe Sync Methods ===

  /**
   * Get product with entitlements and Stripe sync status
   */
  async getProductWithSyncStatus(id: string): Promise<ProductWithSyncStatus | null> {
    const product = await this.getProductWithEntitlements(id);
    if (!product) {
      return null;
    }

    const stripeSyncStatus = await stripeProductSyncService.getSyncStatus(product);
    return { ...product, stripeSyncStatus };
  }

  /**
   * Manually trigger Stripe sync for a product
   */
  async syncProductToStripe(id: string): Promise<{
    success: boolean;
    stripeProductId?: string;
    stripePriceId?: string;
    error?: string;
  }> {
    const product = await productRepository.findById(id);
    if (!product) {
      return { success: false, error: 'Product not found' };
    }

    if (!stripeProductSyncService.isEnabled()) {
      return { success: false, error: 'Stripe not configured' };
    }

    const syncResult = await stripeProductSyncService.syncToStripe(product);

    if (syncResult.synced) {
      // Update local product with Stripe IDs
      await productRepository.update(product.id, {
        stripe_product_id: syncResult.stripeProductId,
        stripe_price_id: syncResult.stripePriceId,
      });

      return {
        success: true,
        stripeProductId: syncResult.stripeProductId,
        stripePriceId: syncResult.stripePriceId,
      };
    }

    return { success: false, error: syncResult.error };
  }

  /**
   * Check if Stripe sync is enabled
   */
  isStripeSyncEnabled(): boolean {
    return stripeProductSyncService.isEnabled();
  }

  // === Product Entitlements ===

  /**
   * Add entitlement to a product
   */
  async addProductEntitlement(input: CreateProductEntitlementInput): Promise<ProductEntitlement> {
    logger.info('Adding product entitlement', {
      product_id: input.product_id,
      resource_type: input.resource_type,
      resource_id: input.resource_id,
    });

    // Check if product exists
    const product = await productRepository.findById(input.product_id);
    if (!product) {
      throw new Error(`Product not found: ${input.product_id}`);
    }

    // Check for duplicate
    const existing = await productEntitlementRepository.findByProductAndResource(
      input.product_id,
      input.resource_type,
      input.resource_id
    );
    if (existing) {
      throw new Error(`Entitlement for this resource already exists on this product`);
    }

    return productEntitlementRepository.create(input);
  }

  /**
   * Get entitlements for a product
   */
  async getProductEntitlements(productId: string): Promise<ProductEntitlement[]> {
    return productEntitlementRepository.findByProductId(productId);
  }

  /**
   * Get entitlements for multiple products
   */
  async getEntitlementsForProducts(
    productIds: string[]
  ): Promise<Map<string, ProductEntitlement[]>> {
    return productEntitlementRepository.findByProductIds(productIds);
  }

  /**
   * Update a product entitlement
   */
  async updateProductEntitlement(
    id: string,
    input: UpdateProductEntitlementInput
  ): Promise<ProductEntitlement | null> {
    return productEntitlementRepository.update(id, input);
  }

  /**
   * Remove entitlement from a product
   */
  async removeProductEntitlement(id: string): Promise<boolean> {
    return productEntitlementRepository.delete(id);
  }

  /**
   * Replace all entitlements for a product
   */
  async setProductEntitlements(
    productId: string,
    entitlements: Array<{
      resource_type: ResourceType;
      resource_id: string;
      duration_days?: number | null;
      quantity?: number;
    }>
  ): Promise<ProductEntitlement[]> {
    logger.info('Replacing product entitlements', {
      product_id: productId,
      count: entitlements.length,
    });

    // Check if product exists
    const product = await productRepository.findById(productId);
    if (!product) {
      throw new Error(`Product not found: ${productId}`);
    }

    return productEntitlementRepository.replaceForProduct(productId, entitlements);
  }
}

export const productService = new ProductService();
