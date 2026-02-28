/**
 * Invoice Number Service
 * Business logic for tenant-specific invoice numbering
 */

import { invoiceNumberConfigRepository } from '../repositories/invoice-number-config.repository';
import { InvoiceNumberConfig, UpdateInvoiceNumberConfigInput } from '../models';
import { logger } from '../../../infrastructure/logging/logger';

export class InvoiceNumberService {
  /**
   * Get the next invoice number for a tenant
   * Thread-safe using database-level locking
   */
  async getNextInvoiceNumber(tenantId: string): Promise<string> {
    const invoiceNumber = await invoiceNumberConfigRepository.getNextInvoiceNumber(tenantId);
    
    logger.info('Generated invoice number', {
      tenantId,
      invoiceNumber,
    });

    return invoiceNumber;
  }

  /**
   * Get config for a tenant
   */
  async getConfig(tenantId: string): Promise<InvoiceNumberConfig> {
    return invoiceNumberConfigRepository.getOrCreate(tenantId);
  }

  /**
   * Update config for a tenant
   */
  async updateConfig(
    tenantId: string,
    input: UpdateInvoiceNumberConfigInput
  ): Promise<InvoiceNumberConfig | null> {
    // Ensure config exists
    await invoiceNumberConfigRepository.getOrCreate(tenantId);

    const config = await invoiceNumberConfigRepository.update(tenantId, input);
    
    if (config) {
      logger.info('Updated invoice number config', {
        tenantId,
        prefix: input.prefix,
        format: input.format,
      });
    }

    return config;
  }

  /**
   * Preview what the next invoice number would look like
   */
  async previewNextNumber(tenantId: string): Promise<string> {
    const config = await invoiceNumberConfigRepository.getOrCreate(tenantId);
    const currentYear = new Date().getFullYear();
    
    let nextNumber = config.current_number + 1;
    if (config.current_year !== currentYear) {
      nextNumber = 1;
    }

    const paddedNumber = String(nextNumber).padStart(config.number_padding, '0');
    
    return config.format
      .replace('{prefix}', config.prefix)
      .replace('{year}', String(currentYear))
      .replace('{number}', paddedNumber);
  }
}

export const invoiceNumberService = new InvoiceNumberService();




