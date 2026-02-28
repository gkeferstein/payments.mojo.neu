/**
 * Tax Settings Repository
 * Data access layer for tax_settings table
 */

import { db } from '../../../infrastructure/database';
import { createId } from '../../../utils/id';
import { TaxSettings, CreateTaxSettingsInput, UpdateTaxSettingsInput } from '../models';
import { parseMetadata, parseFloatSafe } from '../../../utils/database-helpers';

export class TaxSettingsRepository {
  private readonly tableName = 'tax_settings';

  /**
   * Create tax settings for a tenant
   */
  async create(input: CreateTaxSettingsInput): Promise<TaxSettings> {
    // KISS: CUID statt UUID - konsistent mit auth.mojo
    const [settings] = await db(this.tableName)
      .insert({
        id: createId(), // KISS: CUID wird im Code generiert (konsistent mit anderen Tabellen)
        tenant_id: input.tenant_id,
        business_type: input.business_type || 'freiberufler',
        is_heilberuf: input.is_heilberuf !== undefined ? input.is_heilberuf : true,
        bundesland: input.bundesland || null,
        expenses_mode: input.expenses_mode || 'percentage',
        expenses_percent: input.expenses_percent || 0.30,
        expenses_monthly: input.expenses_monthly || null,
        expenses_yearly: input.expenses_yearly || null,
        auto_reserve_enabled: input.auto_reserve_enabled || false,
        reserve_percent: input.reserve_percent || 0.20,
        current_reserve_balance: input.current_reserve_balance || 0,
        first_tax_return_date: input.first_tax_return_date || null,
        last_vorauszahlung_date: input.last_vorauszahlung_date || null,
        metadata: input.metadata ? JSON.stringify(input.metadata) : '{}',
      })
      .returning('*');

    return this.mapToTaxSettings(settings);
  }

  /**
   * Find tax settings by tenant ID
   */
  async findByTenantId(tenantId: string): Promise<TaxSettings | null> {
    const settings = await db(this.tableName).where({ tenant_id: tenantId }).first();
    if (!settings) {
      return null;
    }
    return this.mapToTaxSettings(settings);
  }

  /**
   * Update tax settings
   */
  async update(tenantId: string, input: UpdateTaxSettingsInput): Promise<TaxSettings | null> {
    const updateData: any = {
      updated_at: new Date(),
    };

    if (input.business_type !== undefined) updateData.business_type = input.business_type;
    if (input.is_heilberuf !== undefined) updateData.is_heilberuf = input.is_heilberuf;
    if (input.bundesland !== undefined) updateData.bundesland = input.bundesland;
    if (input.expenses_mode !== undefined) updateData.expenses_mode = input.expenses_mode;
    if (input.expenses_percent !== undefined) updateData.expenses_percent = input.expenses_percent;
    if (input.expenses_monthly !== undefined) updateData.expenses_monthly = input.expenses_monthly;
    if (input.expenses_yearly !== undefined) updateData.expenses_yearly = input.expenses_yearly;
    if (input.auto_reserve_enabled !== undefined) updateData.auto_reserve_enabled = input.auto_reserve_enabled;
    if (input.reserve_percent !== undefined) updateData.reserve_percent = input.reserve_percent;
    if (input.current_reserve_balance !== undefined) updateData.current_reserve_balance = input.current_reserve_balance;
    if (input.first_tax_return_date !== undefined) updateData.first_tax_return_date = input.first_tax_return_date;
    if (input.last_vorauszahlung_date !== undefined) updateData.last_vorauszahlung_date = input.last_vorauszahlung_date;
    if (input.metadata !== undefined) updateData.metadata = JSON.stringify(input.metadata);

    const [updated] = await db(this.tableName)
      .where({ tenant_id: tenantId })
      .update(updateData)
      .returning('*');

    if (!updated) {
      return null;
    }

    return this.mapToTaxSettings(updated);
  }

  /**
   * Delete tax settings (usually not needed, but for completeness)
   */
  async delete(tenantId: string): Promise<boolean> {
    const deleted = await db(this.tableName).where({ tenant_id: tenantId }).delete();
    return deleted > 0;
  }

  /**
   * Map database row to TaxSettings interface
   */
  private mapToTaxSettings(row: any): TaxSettings {
    return {
      id: row.id,
      tenant_id: row.tenant_id,
      business_type: row.business_type,
      is_heilberuf: row.is_heilberuf,
      bundesland: row.bundesland || undefined,
      expenses_mode: row.expenses_mode,
      expenses_percent: parseFloatSafe(row.expenses_percent),
      expenses_monthly: row.expenses_monthly ? parseFloatSafe(row.expenses_monthly) : undefined,
      expenses_yearly: row.expenses_yearly ? parseFloatSafe(row.expenses_yearly) : undefined,
      auto_reserve_enabled: row.auto_reserve_enabled,
      reserve_percent: parseFloatSafe(row.reserve_percent),
      current_reserve_balance: parseFloatSafe(row.current_reserve_balance),
      first_tax_return_date: row.first_tax_return_date ? new Date(row.first_tax_return_date) : undefined,
      last_vorauszahlung_date: row.last_vorauszahlung_date ? new Date(row.last_vorauszahlung_date) : undefined,
      metadata: parseMetadata(row.metadata),
      created_at: new Date(row.created_at),
      updated_at: new Date(row.updated_at),
    };
  }
}

// Singleton instance
let _taxSettingsRepositoryInstance: TaxSettingsRepository | null = null;

export const taxSettingsRepository = {
  getInstance(): TaxSettingsRepository {
    if (!_taxSettingsRepositoryInstance) {
      _taxSettingsRepositoryInstance = new TaxSettingsRepository();
    }
    return _taxSettingsRepositoryInstance;
  },
  
  async create(...args: Parameters<TaxSettingsRepository['create']>) {
    return this.getInstance().create(...args);
  },
  
  async findByTenantId(...args: Parameters<TaxSettingsRepository['findByTenantId']>) {
    return this.getInstance().findByTenantId(...args);
  },
  
  async update(...args: Parameters<TaxSettingsRepository['update']>) {
    return this.getInstance().update(...args);
  },
  
  async delete(...args: Parameters<TaxSettingsRepository['delete']>) {
    return this.getInstance().delete(...args);
  },
};




