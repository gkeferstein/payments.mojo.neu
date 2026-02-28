/**
 * BaseRepository - Tenant-Isolated Data Access Layer
 * 
 * Provides a consistent, type-safe foundation for all domain repositories.
 * Implements automatic tenant isolation for multi-tenancy support.
 * 
 * @example
 * ```typescript
 * class OrderRepository extends BaseRepository<Order> {
 *   protected tableName = 'orders';
 *   
 *   protected mapToEntity(row: any): Order {
 *     return {
 *       id: row.id,
 *       tenant_id: row.tenant_id,
 *       // ... map other fields
 *     };
 *   }
 * }
 * ```
 */

import { Knex } from 'knex';
import { db } from './connection';
import { parseMetadata, parseFloatSafe, parseDateSafe } from '../../utils/database-helpers';
import { NotFoundError, ErrorCode, getUserMessage } from '../errors';
import { logger } from '../logging/logger';

/**
 * Base entity interface - all entities must have these fields
 */
export interface BaseEntity {
  id: string;
  tenant_id?: string;
  created_at: Date;
  updated_at: Date;
}

/**
 * Query options for list operations
 */
export interface QueryOptions {
  limit?: number;
  offset?: number;
  orderBy?: string;
  orderDirection?: 'asc' | 'desc';
  filters?: Record<string, any>;
}

/**
 * Tenant context for all database operations
 */
export interface TenantContext {
  tenantId?: string;
  /** If true, allows access to all tenants (platform admin) */
  isPlatformAdmin?: boolean;
}

/**
 * Abstract BaseRepository with automatic tenant isolation
 */
export abstract class BaseRepository<T extends BaseEntity> {
  /** Database table name */
  protected abstract readonly tableName: string;
  
  /** Entity name for error messages */
  protected abstract readonly entityName: string;
  
  /** Fields that contain JSON data and need parsing */
  protected jsonFields: string[] = ['metadata'];
  
  /** Fields that contain numeric data and need parsing */
  protected numericFields: string[] = [];
  
  /** Fields that contain date data and need parsing */
  protected dateFields: string[] = ['created_at', 'updated_at'];

  /**
   * Maps a database row to the entity type.
   * Override this in subclasses for custom mapping.
   */
  protected abstract mapToEntity(row: any): T;

  /**
   * Gets the base query builder with automatic tenant isolation
   */
  protected getQuery(ctx?: TenantContext): Knex.QueryBuilder {
    let query = db(this.tableName);
    
    // Apply tenant isolation unless platform admin accessing all
    if (ctx?.tenantId && !ctx.isPlatformAdmin) {
      query = query.where(`${this.tableName}.tenant_id`, ctx.tenantId);
    }
    
    return query;
  }

  /**
   * Gets a transaction-aware query builder
   */
  protected getTrxQuery(trx: Knex.Transaction, ctx?: TenantContext): Knex.QueryBuilder {
    let query = trx(this.tableName);
    
    if (ctx?.tenantId && !ctx.isPlatformAdmin) {
      query = query.where(`${this.tableName}.tenant_id`, ctx.tenantId);
    }
    
    return query;
  }

  /**
   * Parses a database row, handling JSON, numeric, and date fields
   */
  protected parseRow(row: any): any {
    if (!row) return row;
    
    const parsed = { ...row };
    
    // Parse JSON fields
    for (const field of this.jsonFields) {
      if (parsed[field] !== undefined) {
        parsed[field] = parseMetadata(parsed[field]);
      }
    }
    
    // Parse numeric fields
    for (const field of this.numericFields) {
      if (parsed[field] !== undefined) {
        parsed[field] = parseFloatSafe(parsed[field]);
      }
    }
    
    // Parse date fields
    for (const field of this.dateFields) {
      if (parsed[field] !== undefined) {
        parsed[field] = parseDateSafe(parsed[field]);
      }
    }
    
    return parsed;
  }

  /**
   * Find entity by ID with tenant isolation
   */
  async findById(id: string, ctx?: TenantContext): Promise<T | null> {
    const row = await this.getQuery(ctx).where('id', id).first();
    
    if (!row) return null;
    
    return this.mapToEntity(this.parseRow(row));
  }

  /**
   * Find entity by ID or throw NotFoundError
   */
  async findByIdOrFail(id: string, ctx?: TenantContext): Promise<T> {
    const entity = await this.findById(id, ctx);
    
    if (!entity) {
      throw new NotFoundError(
        ErrorCode.RESOURCE_NOT_FOUND,
        `${this.entityName} with ID ${id} not found`,
        getUserMessage(ErrorCode.RESOURCE_NOT_FOUND),
        { entityType: this.entityName, id }
      );
    }
    
    return entity;
  }

  /**
   * Find all entities with options
   */
  async findAll(ctx?: TenantContext, options: QueryOptions = {}): Promise<T[]> {
    const {
      limit = 100,
      offset = 0,
      orderBy = 'created_at',
      orderDirection = 'desc',
      filters = {},
    } = options;

    let query = this.getQuery(ctx);

    // Apply filters
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== null) {
        query = query.where(key, value);
      }
    }

    const rows = await query
      .orderBy(orderBy, orderDirection)
      .limit(limit)
      .offset(offset);

    return rows.map((row: any) => this.mapToEntity(this.parseRow(row)));
  }

  /**
   * Count entities matching criteria
   */
  async count(ctx?: TenantContext, filters: Record<string, any> = {}): Promise<number> {
    let query = this.getQuery(ctx);

    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== null) {
        query = query.where(key, value);
      }
    }

    const result = await query.count('* as count').first();
    return parseInt(result?.count as string, 10) || 0;
  }

  /**
   * Create a new entity
   */
  async create(
    data: Partial<T>,
    ctx?: TenantContext,
    trx?: Knex.Transaction
  ): Promise<T> {
    const now = new Date();
    const { createId } = await import('../../utils/id');
    const id = data.id || createId();
    
    const insertData: any = {
      ...data,
      id,
      tenant_id: ctx?.tenantId || data.tenant_id,
      created_at: now,
      updated_at: now,
    };

    // Stringify JSON fields
    for (const field of this.jsonFields) {
      if (insertData[field] && typeof insertData[field] === 'object') {
        insertData[field] = JSON.stringify(insertData[field]);
      }
    }

    const query = trx ? trx(this.tableName) : db(this.tableName);
    const [row] = await query.insert(insertData).returning('*');

    logger.debug(`${this.entityName} created`, { id, tenantId: ctx?.tenantId });

    return this.mapToEntity(this.parseRow(row));
  }

  /**
   * Update an existing entity
   */
  async update(
    id: string,
    data: Partial<T>,
    ctx?: TenantContext,
    trx?: Knex.Transaction
  ): Promise<T | null> {
    const updateData: any = {
      ...data,
      updated_at: new Date(),
    };

    // Remove fields that shouldn't be updated
    delete updateData.id;
    delete updateData.tenant_id;
    delete updateData.created_at;

    // Stringify JSON fields
    for (const field of this.jsonFields) {
      if (updateData[field] && typeof updateData[field] === 'object') {
        updateData[field] = JSON.stringify(updateData[field]);
      }
    }

    const query = trx 
      ? this.getTrxQuery(trx, ctx)
      : this.getQuery(ctx);

    const [row] = await query
      .where('id', id)
      .update(updateData)
      .returning('*');

    if (!row) return null;

    logger.debug(`${this.entityName} updated`, { id, tenantId: ctx?.tenantId });

    return this.mapToEntity(this.parseRow(row));
  }

  /**
   * Delete an entity
   */
  async delete(id: string, ctx?: TenantContext, trx?: Knex.Transaction): Promise<boolean> {
    const query = trx 
      ? this.getTrxQuery(trx, ctx)
      : this.getQuery(ctx);

    const deleted = await query.where('id', id).delete();

    if (deleted > 0) {
      logger.debug(`${this.entityName} deleted`, { id, tenantId: ctx?.tenantId });
    }

    return deleted > 0;
  }

  /**
   * Check if entity exists
   */
  async exists(id: string, ctx?: TenantContext): Promise<boolean> {
    const result = await this.getQuery(ctx)
      .where('id', id)
      .count('* as count')
      .first();
    
    return (parseInt(result?.count as string, 10) || 0) > 0;
  }

  /**
   * Find one entity by criteria
   */
  async findOne(
    criteria: Record<string, any>,
    ctx?: TenantContext
  ): Promise<T | null> {
    let query = this.getQuery(ctx);

    for (const [key, value] of Object.entries(criteria)) {
      if (value !== undefined && value !== null) {
        query = query.where(key, value);
      }
    }

    const row = await query.first();
    if (!row) return null;

    return this.mapToEntity(this.parseRow(row));
  }

  /**
   * Find entities by criteria
   */
  async findBy(
    criteria: Record<string, any>,
    ctx?: TenantContext,
    options: QueryOptions = {}
  ): Promise<T[]> {
    return this.findAll(ctx, { ...options, filters: criteria });
  }

  /**
   * Bulk insert entities
   */
  async bulkCreate(
    items: Partial<T>[],
    ctx?: TenantContext,
    trx?: Knex.Transaction
  ): Promise<T[]> {
    // ctx wird verwendet in tenant_id: ctx?.tenantId (Zeile 371)
    if (items.length === 0) return [];

    const now = new Date();
    const { createId } = await import('../../utils/id');
    const insertData = items.map(item => {
      const data: any = {
        ...item,
        id: item.id || createId(),
        tenant_id: ctx?.tenantId || item.tenant_id,
        created_at: now,
        updated_at: now,
      };

      // Stringify JSON fields
      for (const field of this.jsonFields) {
        if (data[field] && typeof data[field] === 'object') {
          data[field] = JSON.stringify(data[field]);
        }
      }

      return data;
    });

    const query = trx ? trx(this.tableName) : db(this.tableName);
    const rows = await query.insert(insertData).returning('*');

    logger.debug(`${this.entityName} bulk created`, { 
      count: rows.length, 
      tenantId: ctx?.tenantId 
    });

    return rows.map((row: any) => this.mapToEntity(this.parseRow(row)));
  }

  /**
   * Execute a raw query with tenant isolation
   * 
   * ⚠️ WICHTIG: Tenant-Isolation MUSS im SQL selbst implementiert werden!
   * Der ctx-Parameter ist für zukünftige Implementierung reserviert.
   */
  protected async rawQuery<R = any>(
    sql: string,
    bindings: any[] = [],
    _ctx?: TenantContext  // ✅ Prefix mit _ wenn intentional unused (zurzeit nicht implementiert)
  ): Promise<R[]> {
    // ⚠️ SECURITY: For raw queries, tenant isolation MUST be handled in the SQL
    // Der ctx-Parameter ist für zukünftige Implementierung reserviert
    // TODO: Tenant-Isolation für raw queries implementieren (wenn benötigt)
    const result = await db.raw(sql, bindings);
    return result.rows || result;
  }
}

// Re-export helpers for convenience
export { parseMetadata, parseFloatSafe, parseDateSafe };

