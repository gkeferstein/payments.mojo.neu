/**
 * Tax Settings Service
 * Business logic layer for tax settings operations
 */

import { taxSettingsRepository } from '../repositories';
import { TaxSettings, CreateTaxSettingsInput, UpdateTaxSettingsInput } from '../models';
import { logger } from '../../../infrastructure/logging/logger';
import {
  ValidationError,
  ErrorCode,
  getUserMessage,
} from '../../../infrastructure/errors';

export class TaxSettingsService {
  /**
   * Get tax settings for a tenant (creates defaults if not exists)
   */
  async getTaxSettings(tenantId: string): Promise<TaxSettings> {
    let settings = await taxSettingsRepository.findByTenantId(tenantId);
    
    // Create default settings if they don't exist
    if (!settings) {
      // Verify tenant exists before creating tax settings (required for FK constraint)
      const { tenantRepository } = await import('../../tenant/repositories');
      const tenant = await tenantRepository.findById(tenantId);
      
      if (!tenant) {
        throw new ValidationError(
          ErrorCode.VALIDATION_ERROR,
          `Tenant ${tenantId} does not exist`,
          'Tenant existiert nicht',
          { tenant_id: tenantId }
        );
      }
      
      logger.info('Creating default tax settings for tenant', { tenantId });
      settings = await this.createTaxSettings({
        tenant_id: tenantId,
      });
    }
    
    return settings;
  }

  /**
   * Create tax settings
   */
  async createTaxSettings(input: CreateTaxSettingsInput): Promise<TaxSettings> {
    this.validateCreateInput(input);
    
    // Check if settings already exist
    const existing = await taxSettingsRepository.findByTenantId(input.tenant_id);
    if (existing) {
      throw new ValidationError(
        ErrorCode.TAX_SETTINGS_ALREADY_EXISTS,
        `Tax settings already exist for tenant ${input.tenant_id}`,
        getUserMessage(ErrorCode.TAX_SETTINGS_ALREADY_EXISTS),
        { tenant_id: input.tenant_id }
      );
    }
    
    const settings = await taxSettingsRepository.create(input);
    
    logger.info('Tax settings created', {
      tenantId: input.tenant_id,
      settingsId: settings.id,
    });
    
    return settings;
  }

  /**
   * Update tax settings
   */
  async updateTaxSettings(
    tenantId: string,
    input: UpdateTaxSettingsInput
  ): Promise<TaxSettings> {
    this.validateUpdateInput(input);
    
    const settings = await taxSettingsRepository.update(tenantId, input);
    
    if (!settings) {
      // Settings don't exist, create them with the update data
      logger.info('Tax settings not found, creating with update data', { tenantId });
      return await this.createTaxSettings({
        tenant_id: tenantId,
        ...input,
      });
    }
    
    logger.info('Tax settings updated', {
      tenantId,
      settingsId: settings.id,
    });
    
    return settings;
  }

  /**
   * Validate create input
   */
  private validateCreateInput(input: CreateTaxSettingsInput): void {
    if (!input.tenant_id) {
      throw new ValidationError(
        ErrorCode.VALIDATION_ERROR,
        'tenant_id is required',
        'Tenant ID ist erforderlich',
        { field: 'tenant_id' }
      );
    }
    
    if (input.expenses_percent !== undefined && (input.expenses_percent < 0 || input.expenses_percent > 1)) {
      throw new ValidationError(
        ErrorCode.VALIDATION_ERROR,
        'expenses_percent must be between 0 and 1',
        'Ausgaben-Prozentsatz muss zwischen 0 und 1 liegen',
        { field: 'expenses_percent', value: input.expenses_percent }
      );
    }
    
    if (input.reserve_percent !== undefined && (input.reserve_percent < 0 || input.reserve_percent > 1)) {
      throw new ValidationError(
        ErrorCode.VALIDATION_ERROR,
        'reserve_percent must be between 0 and 1',
        'Rücklagen-Prozentsatz muss zwischen 0 und 1 liegen',
        { field: 'reserve_percent', value: input.reserve_percent }
      );
    }
  }

  /**
   * Validate update input
   */
  private validateUpdateInput(input: UpdateTaxSettingsInput): void {
    if (input.expenses_percent !== undefined && (input.expenses_percent < 0 || input.expenses_percent > 1)) {
      throw new ValidationError(
        ErrorCode.VALIDATION_ERROR,
        'expenses_percent must be between 0 and 1',
        'Ausgaben-Prozentsatz muss zwischen 0 und 1 liegen',
        { field: 'expenses_percent', value: input.expenses_percent }
      );
    }
    
    if (input.reserve_percent !== undefined && (input.reserve_percent < 0 || input.reserve_percent > 1)) {
      throw new ValidationError(
        ErrorCode.VALIDATION_ERROR,
        'reserve_percent must be between 0 and 1',
        'Rücklagen-Prozentsatz muss zwischen 0 und 1 liegen',
        { field: 'reserve_percent', value: input.reserve_percent }
      );
    }
  }
}

// Singleton instance
let _taxSettingsServiceInstance: TaxSettingsService | null = null;

export const taxSettingsService = {
  getInstance(): TaxSettingsService {
    if (!_taxSettingsServiceInstance) {
      _taxSettingsServiceInstance = new TaxSettingsService();
    }
    return _taxSettingsServiceInstance;
  },
  
  async getTaxSettings(...args: Parameters<TaxSettingsService['getTaxSettings']>) {
    return this.getInstance().getTaxSettings(...args);
  },
  
  async createTaxSettings(...args: Parameters<TaxSettingsService['createTaxSettings']>) {
    return this.getInstance().createTaxSettings(...args);
  },
  
  async updateTaxSettings(...args: Parameters<TaxSettingsService['updateTaxSettings']>) {
    return this.getInstance().updateTaxSettings(...args);
  },
};

