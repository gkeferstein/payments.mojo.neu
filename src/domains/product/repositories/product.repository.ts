/**
 * Product Repository
 * Data access layer for products table
 */

import { db } from '../../../infrastructure/database';
import { createId } from '../../../utils/id';
import {
  Product,
  CreateProductInput,
  UpdateProductInput,
  ProductFilterOptions,
  ProductStatus,
  ProductType,
  ProductCategory,
  BillingInterval,
} from '../models';
import { parseMetadata, parseFloatSafe } from '../../../utils/database-helpers';

export class ProductRepository {
  private readonly tableName = 'products';

  /**
   * Create a new product
   */
  async create(input: CreateProductInput): Promise<Product> {
    // KISS: CUID statt UUID - konsistent mit auth.mojo
    const [product] = await db(this.tableName)
      .insert({
        id: createId(), // KISS: CUID wird im Code generiert (konsistent mit anderen Tabellen)
        tenant_id: input.tenant_id || null,
        name: input.name,
        description: input.description || null,
        sku: input.sku || null,
        stripe_product_id: input.stripe_product_id || null,
        stripe_price_id: input.stripe_price_id || null,
        product_type: input.product_type || ProductType.ONE_TIME,
        product_category: input.product_category || ProductCategory.PHYSICAL,
        billing_interval: input.billing_interval || null,
        price: input.price,
        currency: input.currency || 'EUR',
        status: input.status || ProductStatus.DRAFT,
        metadata: input.metadata ? JSON.stringify(input.metadata) : '{}',
      })
      .returning('*');

    return this.mapToProduct(product);
  }

  /**
   * Find product by ID
   */
  async findById(id: string): Promise<Product | null> {
    const product = await db(this.tableName).where({ id }).first();
    if (!product) {
      return null;
    }
    return this.mapToProduct(product);
  }

  /**
   * Find product by SKU and tenant
   */
  async findBySku(sku: string, tenantId: string | null): Promise<Product | null> {
    const query = db(this.tableName).where({ sku });

    if (tenantId) {
      query.where({ tenant_id: tenantId });
    } else {
      query.whereNull('tenant_id');
    }

    const product = await query.first();
    if (!product) {
      return null;
    }
    return this.mapToProduct(product);
  }

  /**
   * Find product by Stripe product ID
   */
  async findByStripeProductId(stripeProductId: string): Promise<Product | null> {
    const product = await db(this.tableName).where({ stripe_product_id: stripeProductId }).first();
    if (!product) {
      return null;
    }
    return this.mapToProduct(product);
  }

  /**
   * Find product by Stripe price ID
   */
  async findByStripePriceId(stripePriceId: string): Promise<Product | null> {
    const product = await db(this.tableName).where({ stripe_price_id: stripePriceId }).first();
    if (!product) {
      return null;
    }
    return this.mapToProduct(product);
  }

  /**
   * Find all products with optional filters
   */
  async findAll(options: ProductFilterOptions = {}): Promise<Product[]> {
    const query = db(this.tableName);

    if (options.tenant_id !== undefined) {
      if (options.tenant_id === null) {
        query.whereNull('tenant_id');
      } else {
        query.where({ tenant_id: options.tenant_id });
      }
    }

    if (options.status) {
      query.where({ status: options.status });
    }

    if (options.product_type) {
      query.where({ product_type: options.product_type });
    }

    if (options.product_category) {
      query.where({ product_category: options.product_category });
    }

    query.orderBy('created_at', 'desc');

    if (options.limit) {
      query.limit(options.limit);
    }

    if (options.offset) {
      query.offset(options.offset);
    }

    const products = await query;
    return products.map((p: any) => this.mapToProduct(p));
  }

  /**
   * Find products by tenant (including global products)
   */
  async findByTenant(
    tenantId: string,
    options: Omit<ProductFilterOptions, 'tenant_id'> = {}
  ): Promise<Product[]> {
    const query = db(this.tableName).where(function () {
      this.where({ tenant_id: tenantId }).orWhereNull('tenant_id');
    });

    if (options.status) {
      query.where({ status: options.status });
    }

    if (options.product_type) {
      query.where({ product_type: options.product_type });
    }

    if (options.product_category) {
      query.where({ product_category: options.product_category });
    }

    query.orderBy('created_at', 'desc');

    if (options.limit) {
      query.limit(options.limit);
    }

    if (options.offset) {
      query.offset(options.offset);
    }

    const products = await query;
    return products.map((p: any) => this.mapToProduct(p));
  }

  /**
   * Update a product
   */
  async update(id: string, input: UpdateProductInput): Promise<Product | null> {
    const updateData: Record<string, any> = {
      updated_at: new Date(),
    };

    if (input.name !== undefined) updateData.name = input.name;
    if (input.description !== undefined) updateData.description = input.description;
    if (input.sku !== undefined) updateData.sku = input.sku;
    if (input.stripe_product_id !== undefined)
      updateData.stripe_product_id = input.stripe_product_id;
    if (input.stripe_price_id !== undefined) updateData.stripe_price_id = input.stripe_price_id;
    if (input.product_type !== undefined) updateData.product_type = input.product_type;
    if (input.product_category !== undefined) updateData.product_category = input.product_category;
    if (input.billing_interval !== undefined) updateData.billing_interval = input.billing_interval;
    if (input.price !== undefined) updateData.price = input.price;
    if (input.currency !== undefined) updateData.currency = input.currency;
    if (input.status !== undefined) updateData.status = input.status;
    if (input.metadata !== undefined) updateData.metadata = JSON.stringify(input.metadata);

    const [product] = await db(this.tableName).where({ id }).update(updateData).returning('*');

    if (!product) {
      return null;
    }
    return this.mapToProduct(product);
  }

  /**
   * Update product status
   */
  async updateStatus(id: string, status: ProductStatus): Promise<Product | null> {
    return this.update(id, { status });
  }

  /**
   * Delete a product (soft delete by setting status to archived)
   */
  async delete(id: string): Promise<boolean> {
    const result = await this.updateStatus(id, ProductStatus.ARCHIVED);
    return result !== null;
  }

  /**
   * Hard delete a product (use with caution)
   */
  async hardDelete(id: string): Promise<boolean> {
    const deleted = await db(this.tableName).where({ id }).del();
    return deleted > 0;
  }

  /**
   * Count products with optional filters
   */
  async count(options: ProductFilterOptions = {}): Promise<number> {
    const query = db(this.tableName);

    if (options.tenant_id !== undefined) {
      if (options.tenant_id === null) {
        query.whereNull('tenant_id');
      } else {
        query.where({ tenant_id: options.tenant_id });
      }
    }

    if (options.status) {
      query.where({ status: options.status });
    }

    if (options.product_type) {
      query.where({ product_type: options.product_type });
    }

    if (options.product_category) {
      query.where({ product_category: options.product_category });
    }

    const [{ count }] = await query.count('id as count');
    return parseInt(count as string, 10);
  }

  /**
   * Map database row to Product interface
   */
  private mapToProduct(row: any): Product {
    return {
      id: row.id,
      tenant_id: row.tenant_id,
      name: row.name,
      description: row.description,
      sku: row.sku,
      stripe_product_id: row.stripe_product_id,
      stripe_price_id: row.stripe_price_id,
      product_type: row.product_type as ProductType,
      product_category: (row.product_category as ProductCategory) || ProductCategory.PHYSICAL,
      billing_interval: row.billing_interval as BillingInterval | null,
      price: parseFloatSafe(row.price),
      currency: row.currency,
      status: row.status as ProductStatus,
      metadata: parseMetadata(row.metadata),
      created_at: new Date(row.created_at),
      updated_at: new Date(row.updated_at),
    };
  }
}

export const productRepository = new ProductRepository();
