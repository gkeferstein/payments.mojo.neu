/**
 * Tax Settings Controller
 * Handles HTTP requests for tax settings endpoints
 */

import { Request, Response } from 'express';
import { taxSettingsService } from '../../../domains/tax/services';
import { logger } from '../../../infrastructure/logging/logger';
import { AppError } from '../../../infrastructure/errors';

export class TaxSettingsController {
  /**
   * GET /api/v1/tax-settings
   * Get tax settings for current tenant
   */
  async getTaxSettings(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = (req as any).tenantId;

      if (!tenantId) {
        res.status(403).json({
          success: false,
          error: {
            message: 'Tenant context required',
            code: 'FORBIDDEN',
          },
        });
        return;
      }

      const settings = await taxSettingsService.getTaxSettings(tenantId);

      res.status(200).json({
        success: true,
        data: settings,
      });
    } catch (error: any) {
      logger.error('Error getting tax settings', {
        error: error.message,
        stack: error.stack,
        tenantId: (req as any).tenantId,
      });
      
      if (error instanceof AppError) {
        res.status(error.statusCode).json({
          success: false,
          error: error.toJSON(),
        });
      } else {
        res.status(500).json({
          success: false,
          error: {
            message: 'Failed to get tax settings',
            code: 'INTERNAL_ERROR',
          },
        });
      }
    }
  }

  /**
   * PUT /api/v1/tax-settings
   * Update tax settings for current tenant
   */
  async updateTaxSettings(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = (req as any).tenantId;

      if (!tenantId) {
        res.status(403).json({
          success: false,
          error: {
            message: 'Tenant context required',
            code: 'FORBIDDEN',
          },
        });
        return;
      }

      const input = req.body;
      const settings = await taxSettingsService.updateTaxSettings(tenantId, input);

      res.status(200).json({
        success: true,
        data: settings,
      });
    } catch (error: any) {
      logger.error('Error updating tax settings', {
        error: error.message,
        stack: error.stack,
        tenantId: (req as any).tenantId,
      });
      
      if (error instanceof AppError) {
        res.status(error.statusCode).json({
          success: false,
          error: error.toJSON(),
        });
      } else {
        res.status(500).json({
          success: false,
          error: {
            message: 'Failed to update tax settings',
            code: 'INTERNAL_ERROR',
          },
        });
      }
    }
  }
}

// Singleton instance
let _taxSettingsControllerInstance: TaxSettingsController | null = null;

interface TaxSettingsControllerInterface {
  getInstance(): TaxSettingsController;
  getTaxSettings(...args: Parameters<TaxSettingsController['getTaxSettings']>): Promise<void>;
  updateTaxSettings(...args: Parameters<TaxSettingsController['updateTaxSettings']>): Promise<void>;
}

export const taxSettingsController: TaxSettingsControllerInterface = {
  getInstance(): TaxSettingsController {
    if (!_taxSettingsControllerInstance) {
      _taxSettingsControllerInstance = new TaxSettingsController();
    }
    return _taxSettingsControllerInstance;
  },
  
  async getTaxSettings(...args: Parameters<TaxSettingsController['getTaxSettings']>) {
    return this.getInstance().getTaxSettings(...args);
  },
  
  async updateTaxSettings(...args: Parameters<TaxSettingsController['updateTaxSettings']>) {
    return this.getInstance().updateTaxSettings(...args);
  },
};

