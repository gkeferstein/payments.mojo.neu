/**
 * Product Entitlement Repository
 * Data access layer for product_entitlements table
 */

import { db } from '../../../infrastructure/database';
import { createId } from '../../../utils/id';
import {
  ProductEntitlement,
  CreateProductEntitlementInput,
  UpdateProductEntitlementInput,
  ResourceType,
} from '../models';

export class ProductEntitlementRepository {
  private readonly tableName = 'product_entitlements';

  /**
   * Create a new product entitlement
   */
  async create(input: CreateProductEntitlementInput): Promise<ProductEntitlement> {
    // KISS: CUID statt UUID - konsistent mit auth.mojo
    const [entitlement] = await db(this.tableName)
      .insert({
        id: createId(), // KISS: CUID wird im Code generiert (konsistent mit anderen Tabellen)
        product_id: input.product_id,
        resource_type: input.resource_type,
        resource_id: input.resource_id,
        duration_days: input.duration_days ?? null,
        quantity: input.quantity ?? 1,
        metadata: input.metadata ? JSON.stringify(input.metadata) : '{}',
      })
      .returning('*');

    return this.mapToProductEntitlement(entitlement);
  }

  /**
   * Create multiple product entitlements
   */
  async createMany(inputs: CreateProductEntitlementInput[]): Promise<ProductEntitlement[]> {
    if (inputs.length === 0) {
      return [];
    }

    // KISS: CUID statt UUID - konsistent mit auth.mojo
    const toInsert = inputs.map((input) => ({
      id: createId(), // KISS: CUID wird im Code generiert (konsistent mit anderen Tabellen)
      product_id: input.product_id,
      resource_type: input.resource_type,
      resource_id: input.resource_id,
      duration_days: input.duration_days ?? null,
      quantity: input.quantity ?? 1,
      metadata: input.metadata ? JSON.stringify(input.metadata) : '{}',
    }));

    const entitlements = await db(this.tableName).insert(toInsert).returning('*');
    return entitlements.map((e: any) => this.mapToProductEntitlement(e));
  }

  /**
   * Find product entitlement by ID
   */
  async findById(id: string): Promise<ProductEntitlement | null> {
    const entitlement = await db(this.tableName).where({ id }).first();
    if (!entitlement) {
      return null;
    }
    return this.mapToProductEntitlement(entitlement);
  }

  /**
   * Find all entitlements for a product
   */
  async findByProductId(productId: string): Promise<ProductEntitlement[]> {
    const entitlements = await db(this.tableName)
      .where({ product_id: productId })
      .orderBy('created_at', 'asc');
    return entitlements.map((e: any) => this.mapToProductEntitlement(e));
  }

  /**
   * Find all entitlements for multiple products
   */
  async findByProductIds(productIds: string[]): Promise<Map<string, ProductEntitlement[]>> {
    if (productIds.length === 0) {
      return new Map();
    }

    const entitlements = await db(this.tableName)
      .whereIn('product_id', productIds)
      .orderBy('product_id')
      .orderBy('created_at', 'asc');

    const result = new Map<string, ProductEntitlement[]>();

    for (const e of entitlements) {
      const mapped = this.mapToProductEntitlement(e);
      const existing = result.get(mapped.product_id) || [];
      existing.push(mapped);
      result.set(mapped.product_id, existing);
    }

    return result;
  }

  /**
   * Find entitlement by product and resource
   */
  async findByProductAndResource(
    productId: string,
    resourceType: ResourceType,
    resourceId: string
  ): Promise<ProductEntitlement | null> {
    const entitlement = await db(this.tableName)
      .where({
        product_id: productId,
        resource_type: resourceType,
        resource_id: resourceId,
      })
      .first();

    if (!entitlement) {
      return null;
    }
    return this.mapToProductEntitlement(entitlement);
  }

  /**
   * Update a product entitlement
   */
  async update(
    id: string,
    input: UpdateProductEntitlementInput
  ): Promise<ProductEntitlement | null> {
    const updateData: Record<string, any> = {
      updated_at: new Date(),
    };

    if (input.resource_type !== undefined) updateData.resource_type = input.resource_type;
    if (input.resource_id !== undefined) updateData.resource_id = input.resource_id;
    if (input.duration_days !== undefined) updateData.duration_days = input.duration_days;
    if (input.quantity !== undefined) updateData.quantity = input.quantity;
    if (input.metadata !== undefined) updateData.metadata = JSON.stringify(input.metadata);

    const [entitlement] = await db(this.tableName).where({ id }).update(updateData).returning('*');

    if (!entitlement) {
      return null;
    }
    return this.mapToProductEntitlement(entitlement);
  }

  /**
   * Delete a product entitlement
   */
  async delete(id: string): Promise<boolean> {
    const deleted = await db(this.tableName).where({ id }).del();
    return deleted > 0;
  }

  /**
   * Delete all entitlements for a product
   */
  async deleteByProductId(productId: string): Promise<number> {
    return await db(this.tableName).where({ product_id: productId }).del();
  }

  /**
   * Replace all entitlements for a product (delete existing, create new)
   */
  async replaceForProduct(
    productId: string,
    inputs: Omit<CreateProductEntitlementInput, 'product_id'>[]
  ): Promise<ProductEntitlement[]> {
    return await db.transaction(async (trx) => {
      // Delete existing
      await trx(this.tableName).where({ product_id: productId }).del();

      // Create new
      if (inputs.length === 0) {
        return [];
      }

      // KISS: CUID statt UUID - konsistent mit auth.mojo
      const toInsert = inputs.map((input) => ({
        id: createId(), // KISS: CUID wird im Code generiert (konsistent mit anderen Tabellen)
        product_id: productId,
        resource_type: input.resource_type,
        resource_id: input.resource_id,
        duration_days: input.duration_days ?? null,
        quantity: input.quantity ?? 1,
        metadata: input.metadata ? JSON.stringify(input.metadata) : '{}',
      }));

      const entitlements = await trx(this.tableName).insert(toInsert).returning('*');
      return entitlements.map((e: any) => this.mapToProductEntitlement(e));
    });
  }

  /**
   * Map database row to ProductEntitlement interface
   */
  private mapToProductEntitlement(row: any): ProductEntitlement {
    return {
      id: row.id,
      product_id: row.product_id,
      resource_type: row.resource_type as ResourceType,
      resource_id: row.resource_id,
      duration_days: row.duration_days,
      quantity: row.quantity,
      metadata: typeof row.metadata === 'string' ? JSON.parse(row.metadata) : row.metadata,
      created_at: new Date(row.created_at),
      updated_at: new Date(row.updated_at),
    };
  }
}

export const productEntitlementRepository = new ProductEntitlementRepository();
