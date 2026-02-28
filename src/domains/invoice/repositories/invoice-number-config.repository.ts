/**
 * Invoice Number Config Repository
 * Data access layer for invoice_number_configs table
 */

import { db } from '../../../infrastructure/database';
import {
  InvoiceNumberConfig,
  CreateInvoiceNumberConfigInput,
  UpdateInvoiceNumberConfigInput,
} from '../models';

export class InvoiceNumberConfigRepository {
  private readonly tableName = 'invoice_number_configs';

  /**
   * Get or create config for a tenant
   */
  async getOrCreate(tenantId: string): Promise<InvoiceNumberConfig> {
    const existing = await this.findByTenantId(tenantId);
    if (existing) {
      return existing;
    }

    return this.create({ tenant_id: tenantId });
  }

  /**
   * Find config by tenant ID
   */
  async findByTenantId(tenantId: string): Promise<InvoiceNumberConfig | null> {
    const config = await db(this.tableName).where({ tenant_id: tenantId }).first();
    if (!config) {
      return null;
    }
    return this.mapToConfig(config);
  }

  /**
   * Create a new config
   */
  async create(input: CreateInvoiceNumberConfigInput): Promise<InvoiceNumberConfig> {
    const currentYear = new Date().getFullYear();

    const [config] = await db(this.tableName)
      .insert({
        tenant_id: input.tenant_id,
        prefix: input.prefix || 'INV',
        format: input.format || '{prefix}-{year}-{number}',
        number_padding: input.number_padding || 5,
        current_year: currentYear,
        current_number: 0,
      })
      .returning('*');

    return this.mapToConfig(config);
  }

  /**
   * Update config
   */
  async update(tenantId: string, input: UpdateInvoiceNumberConfigInput): Promise<InvoiceNumberConfig | null> {
    const updateData: Record<string, any> = {
      updated_at: new Date(),
    };

    if (input.prefix !== undefined) updateData.prefix = input.prefix;
    if (input.format !== undefined) updateData.format = input.format;
    if (input.number_padding !== undefined) updateData.number_padding = input.number_padding;

    const [config] = await db(this.tableName)
      .where({ tenant_id: tenantId })
      .update(updateData)
      .returning('*');

    if (!config) {
      return null;
    }
    return this.mapToConfig(config);
  }

  /**
   * Get next invoice number for a tenant
   * Uses database transaction with row-level locking to prevent duplicates
   */
  async getNextInvoiceNumber(tenantId: string): Promise<string> {
    return await db.transaction(async (trx) => {
      const currentYear = new Date().getFullYear();

      // Get or create config with row-level lock
      let config = await trx(this.tableName)
        .where({ tenant_id: tenantId })
        .forUpdate()
        .first();

      if (!config) {
        // Create new config
        [config] = await trx(this.tableName)
          .insert({
            tenant_id: tenantId,
            prefix: 'INV',
            format: '{prefix}-{year}-{number}',
            number_padding: 5,
            current_year: currentYear,
            current_number: 1,
          })
          .returning('*');
      } else {
        // Check if year changed - reset counter
        if (config.current_year !== currentYear) {
          config.current_year = currentYear;
          config.current_number = 1;
        } else {
          config.current_number += 1;
        }

        // Update config
        await trx(this.tableName)
          .where({ tenant_id: tenantId })
          .update({
            current_year: config.current_year,
            current_number: config.current_number,
            updated_at: new Date(),
          });
      }

      // Format invoice number
      const paddedNumber = String(config.current_number).padStart(config.number_padding, '0');
      
      return config.format
        .replace('{prefix}', config.prefix)
        .replace('{year}', String(config.current_year))
        .replace('{number}', paddedNumber);
    });
  }

  /**
   * Map database row to interface
   */
  private mapToConfig(row: any): InvoiceNumberConfig {
    return {
      tenant_id: row.tenant_id,
      prefix: row.prefix,
      format: row.format,
      number_padding: row.number_padding,
      current_year: row.current_year,
      current_number: row.current_number,
      created_at: new Date(row.created_at),
      updated_at: new Date(row.updated_at),
    };
  }
}

export const invoiceNumberConfigRepository = new InvoiceNumberConfigRepository();




