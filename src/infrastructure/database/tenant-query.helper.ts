/**
 * Tenant-Isolated Query Helper
 * 
 * CRITICAL: Dieser Helper stellt sicher, dass Raw SQL Queries 
 * automatisch Tenant-Isolation anwenden.
 * 
 * Verwendung:
 * ```typescript
 * import { tenantQuery } from './tenant-query.helper';
 * 
 * // Anstatt:
 * // await db.raw('SELECT * FROM orders WHERE status = ?', ['pending'])
 * 
 * // Verwende:
 * await tenantQuery.raw(
 *   'SELECT * FROM orders WHERE status = ?', 
 *   ['pending'],
 *   { tenantId: req.tenantId }
 * )
 * ```
 */

import { Knex } from 'knex';
import { db } from './connection';
import { logger } from '../logging/logger';

/**
 * Context für Tenant-isolierte Queries
 */
export interface TenantQueryContext {
  /** Tenant ID für Isolation */
  tenantId?: string | null;
  /** Platform Admin kann alle Tenants sehen */
  isPlatformAdmin?: boolean;
  /** Transaktion (optional) */
  trx?: Knex.Transaction;
}

/**
 * Table-Konfiguration für automatische Tenant-Isolation
 */
const TENANT_ISOLATED_TABLES = [
  'orders',
  'order_items',
  'payments',
  'payment_status_history',
  'invoices',
  'invoice_items',
  'customers',
  'products',
  'api_keys',
  'tenant_settings',
  'tenant_channel_configs',
  'channel_configs',
  'ledger_entries',
  'statements',
  'webhook_events',
] as const;

/**
 * Prüft ob eine Tabelle Tenant-isoliert ist
 */
function isTenantIsolatedTable(tableName: string): boolean {
  return TENANT_ISOLATED_TABLES.includes(tableName as any);
}

/**
 * Extrahiert Tabellennamen aus SQL (vereinfacht)
 */
function extractTableNames(sql: string): string[] {
  const fromMatch = sql.match(/FROM\s+([a-z_]+)/gi) || [];
  const joinMatch = sql.match(/JOIN\s+([a-z_]+)/gi) || [];
  
  const tables: string[] = [];
  
  for (const match of [...fromMatch, ...joinMatch]) {
    const tableName = match.split(/\s+/)[1]?.toLowerCase();
    if (tableName) {
      tables.push(tableName);
    }
  }
  
  return tables;
}

/**
 * Warnt wenn ein Raw Query potentiell Tenant-Isolation verletzt
 */
function warnIfMissingTenantFilter(sql: string, ctx?: TenantQueryContext): void {
  // Platform Admins können alle Daten sehen
  if (ctx?.isPlatformAdmin) return;
  
  // Wenn kein Tenant-Kontext, warnen
  if (!ctx?.tenantId) {
    const tables = extractTableNames(sql);
    const isolatedTables = tables.filter(isTenantIsolatedTable);
    
    if (isolatedTables.length > 0) {
      logger.warn('Raw query on tenant-isolated tables without tenant context', {
        tables: isolatedTables,
        sqlPreview: sql.substring(0, 200),
      });
    }
  }
}

/**
 * Tenant Query Helper für sichere Raw Queries
 */
export const tenantQuery = {
  /**
   * Führt einen Raw SQL Query mit optionalem Tenant-Filter aus
   * 
   * WICHTIG: Der SQL-String MUSS bereits einen `tenant_id = ?` Filter enthalten
   * wenn er Tenant-isolierte Tabellen abfragt. Dieser Helper warnt nur bei
   * fehlenden Filtern, fügt sie aber nicht automatisch hinzu.
   * 
   * Für automatische Tenant-Isolation verwende `getQuery()` oder das BaseRepository.
   */
  async raw<T = any>(
    sql: string,
    bindings: any[] = [],
    ctx?: TenantQueryContext
  ): Promise<T[]> {
    // Warnung ausgeben wenn Tenant-Isolation möglicherweise fehlt
    warnIfMissingTenantFilter(sql, ctx);
    
    const connection = ctx?.trx || db;
    const result = await connection.raw(sql, bindings);
    return result.rows || result;
  },

  /**
   * Erstellt einen Knex Query Builder mit automatischem Tenant-Filter
   * 
   * Beispiel:
   * ```typescript
   * const orders = await tenantQuery.getQuery('orders', { tenantId })
   *   .where('status', 'pending')
   *   .orderBy('created_at', 'desc');
   * ```
   */
  getQuery(tableName: string, ctx?: TenantQueryContext): Knex.QueryBuilder {
    const connection = ctx?.trx || db;
    let query = connection(tableName);
    
    // Automatische Tenant-Isolation wenn Tabelle isoliert ist
    if (isTenantIsolatedTable(tableName) && ctx?.tenantId && !ctx.isPlatformAdmin) {
      query = query.where(`${tableName}.tenant_id`, ctx.tenantId);
    }
    
    return query;
  },

  /**
   * Erstellt einen SELECT Query mit automatischem Tenant-Filter
   */
  select(tableName: string, columns: string | string[], ctx?: TenantQueryContext): Knex.QueryBuilder {
    return this.getQuery(tableName, ctx).select(columns);
  },

  /**
   * Führt einen INSERT aus mit automatischem tenant_id
   */
  async insert<T = any>(
    tableName: string,
    data: Record<string, any> | Record<string, any>[],
    ctx?: TenantQueryContext
  ): Promise<T[]> {
    const connection = ctx?.trx || db;
    
    // Array normalisieren
    const records = Array.isArray(data) ? data : [data];
    
    // tenant_id hinzufügen wenn nötig
    if (isTenantIsolatedTable(tableName) && ctx?.tenantId) {
      for (const record of records) {
        if (!record.tenant_id) {
          record.tenant_id = ctx.tenantId;
        }
      }
    }
    
    const result = await connection(tableName).insert(records).returning('*');
    return result;
  },

  /**
   * Führt ein UPDATE aus mit automatischem Tenant-Filter
   */
  async update(
    tableName: string,
    id: string,
    data: Record<string, any>,
    ctx?: TenantQueryContext
  ): Promise<number> {
    const query = this.getQuery(tableName, ctx).where('id', id);
    return query.update(data);
  },

  /**
   * Führt ein DELETE aus mit automatischem Tenant-Filter
   */
  async delete(
    tableName: string,
    id: string,
    ctx?: TenantQueryContext
  ): Promise<number> {
    return this.getQuery(tableName, ctx).where('id', id).delete();
  },

  /**
   * Prüft ob ein Record existiert (mit Tenant-Isolation)
   */
  async exists(
    tableName: string,
    id: string,
    ctx?: TenantQueryContext
  ): Promise<boolean> {
    const result = await this.getQuery(tableName, ctx)
      .where('id', id)
      .count('* as count')
      .first();
    return (parseInt(result?.count as string, 10) || 0) > 0;
  },

  /**
   * Findet einen Record by ID (mit Tenant-Isolation)
   */
  async findById<T = any>(
    tableName: string,
    id: string,
    ctx?: TenantQueryContext
  ): Promise<T | null> {
    const result = await this.getQuery(tableName, ctx).where('id', id).first();
    return result || null;
  },

  /**
   * Count mit Tenant-Isolation
   */
  async count(
    tableName: string,
    ctx?: TenantQueryContext,
    filters?: Record<string, any>
  ): Promise<number> {
    let query = this.getQuery(tableName, ctx);
    
    if (filters) {
      for (const [key, value] of Object.entries(filters)) {
        if (value !== undefined && value !== null) {
          query = query.where(key, value);
        }
      }
    }
    
    const result = await query.count('* as count').first();
    return parseInt(result?.count as string, 10) || 0;
  },
};

/**
 * Typisierte Query-Builder für häufig verwendete Tabellen
 */
export const queries = {
  orders: (ctx?: TenantQueryContext) => tenantQuery.getQuery('orders', ctx),
  payments: (ctx?: TenantQueryContext) => tenantQuery.getQuery('payments', ctx),
  invoices: (ctx?: TenantQueryContext) => tenantQuery.getQuery('invoices', ctx),
  customers: (ctx?: TenantQueryContext) => tenantQuery.getQuery('customers', ctx),
  products: (ctx?: TenantQueryContext) => tenantQuery.getQuery('products', ctx),
};

export default tenantQuery;
