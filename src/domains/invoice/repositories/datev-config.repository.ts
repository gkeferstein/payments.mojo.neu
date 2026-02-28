/**
 * DATEV Configuration Repository
 * Data access layer for DATEV configuration operations
 */

import { db } from '../../../infrastructure/database';
import {
  DatevConfig,
  CreateDatevConfigInput,
  UpdateDatevConfigInput,
  ChartOfAccounts,
} from '../models';

export class DatevConfigRepository {
  private readonly tableName = 'datev_configs';

  /**
   * Find DATEV configuration by tenant ID
   */
  async findByTenantId(tenantId: string): Promise<DatevConfig | null> {
    const config = await db(this.tableName).where({ tenant_id: tenantId }).first();
    if (!config) {
      return null;
    }
    return this.mapToDatevConfig(config);
  }

  /**
   * Create or update DATEV configuration (upsert)
   */
  async upsert(tenantId: string, input: CreateDatevConfigInput | UpdateDatevConfigInput): Promise<DatevConfig> {
    const existing = await this.findByTenantId(tenantId);

    const configData: any = {
      tenant_id: tenantId,
      chart_of_accounts: input.chart_of_accounts || ChartOfAccounts.SKR03,
      revenue_account_19: input.revenue_account_19 || '8400',
      revenue_account_7: input.revenue_account_7 || '8401',
      revenue_account_0: input.revenue_account_0 || '8402',
      tax_account_19: input.tax_account_19 || '1776',
      tax_account_7: input.tax_account_7 || '1777',
      bank_account: input.bank_account !== undefined ? input.bank_account : null,
      enabled: input.enabled !== undefined ? input.enabled : true,
      updated_at: new Date(),
    };

    if (existing) {
      // Update existing configuration
      const [updated] = await db(this.tableName)
        .where({ tenant_id: tenantId })
        .update(configData)
        .returning('*');
      return this.mapToDatevConfig(updated);
    } else {
      // Create new configuration
      configData.created_at = new Date();
      const [created] = await db(this.tableName).insert(configData).returning('*');
      return this.mapToDatevConfig(created);
    }
  }

  /**
   * Delete DATEV configuration for a tenant
   */
  async deleteByTenantId(tenantId: string): Promise<boolean> {
    const deleted = await db(this.tableName).where({ tenant_id: tenantId }).delete();
    return deleted > 0;
  }

  /**
   * Map database row to DatevConfig interface
   */
  private mapToDatevConfig(row: any): DatevConfig {
    return {
      tenant_id: row.tenant_id,
      chart_of_accounts: row.chart_of_accounts as ChartOfAccounts,
      revenue_account_19: row.revenue_account_19,
      revenue_account_7: row.revenue_account_7,
      revenue_account_0: row.revenue_account_0,
      tax_account_19: row.tax_account_19,
      tax_account_7: row.tax_account_7,
      bank_account: row.bank_account,
      enabled: row.enabled,
      created_at: new Date(row.created_at),
      updated_at: new Date(row.updated_at),
    };
  }
}

export const datevConfigRepository = new DatevConfigRepository();




