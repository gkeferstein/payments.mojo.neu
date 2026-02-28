/**
 * GDPR Controller (Internal API)
 * DSGVO compliance endpoints for accounts.mojo integration
 *
 * These endpoints are only accessible via SERVICE_API_KEY authentication
 */

import { Request, Response } from 'express';
import { logger } from '../../../infrastructure/logging/logger';
import { gdprService } from '../../../domains/customer/services/gdpr.service';
import { customerClerkMappingRepository } from '../../../domains/customer/repositories/customer-clerk-mapping.repository';
// import { customerRepository } from '../../../domains/customer/repositories/customer.repository'; // Unused

/**
 * GET /api/internal/gdpr/export/:customerId
 * Export all customer data for DSGVO "Right to Access" (Art. 15)
 */
export async function exportCustomerData(req: Request, res: Response): Promise<void> {
  try {
    const { customerId } = req.params;

    if (!customerId) {
      res.status(400).json({
        success: false,
        error: {
          message: 'Customer ID is required',
          code: 'VALIDATION_ERROR',
        },
      });
      return;
    }

    const exportData = await gdprService.exportCustomerData(customerId);

    logger.info('GDPR data export completed', {
      customer_id: customerId,
      service: (req as any).serviceName || 'unknown',
    });

    res.status(200).json(exportData);
  } catch (error: any) {
    logger.error('GDPR export failed', error instanceof Error ? error : undefined, {
      customer_id: req.params.customerId,
      service: (req as any).serviceName || 'unknown',
    });

    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to export customer data',
        code: 'INTERNAL_ERROR',
      },
    });
  }
}

/**
 * GET /api/internal/gdpr/export-by-clerk/:clerkUserId
 * Export customer data by Clerk user ID
 */
export async function exportCustomerDataByClerkUserId(req: Request, res: Response): Promise<void> {
  try {
    const { clerkUserId } = req.params;

    if (!clerkUserId) {
      res.status(400).json({
        success: false,
        error: {
          message: 'Clerk User ID is required',
          code: 'VALIDATION_ERROR',
        },
      });
      return;
    }

    const exportData = await gdprService.exportCustomerDataByClerkUserId(clerkUserId);

    if (!exportData) {
      res.status(404).json({
        success: false,
        error: {
          message: 'Customer not found for this Clerk user ID',
          code: 'NOT_FOUND',
        },
      });
      return;
    }

    logger.info('GDPR data export by Clerk ID completed', {
      clerk_user_id: clerkUserId,
      customer_id: exportData.customer.id,
      service: (req as any).serviceName || 'unknown',
    });

    res.status(200).json(exportData);
  } catch (error: any) {
    logger.error('GDPR export by Clerk ID failed', error instanceof Error ? error : undefined, {
      clerk_user_id: req.params.clerkUserId,
      service: (req as any).serviceName || 'unknown',
    });

    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to export customer data',
        code: 'INTERNAL_ERROR',
      },
    });
  }
}

/**
 * POST /api/internal/gdpr/anonymize/:customerId
 * Anonymize customer data for DSGVO "Right to be Forgotten" (Art. 17)
 */
export async function anonymizeCustomer(req: Request, res: Response): Promise<void> {
  try {
    const { customerId } = req.params;
    const { reason, request_id } = req.body;

    if (!customerId) {
      res.status(400).json({
        success: false,
        error: {
          message: 'Customer ID is required',
          code: 'VALIDATION_ERROR',
        },
      });
      return;
    }

    if (!reason) {
      res.status(400).json({
        success: false,
        error: {
          message: 'Reason is required',
          code: 'VALIDATION_ERROR',
        },
      });
      return;
    }

    const result = await gdprService.anonymizeCustomer(customerId, reason, request_id);

    logger.info('Customer anonymized', {
      customer_id: customerId,
      request_id,
      service: (req as any).serviceName || 'unknown',
    });

    res.status(200).json(result);
  } catch (error: any) {
    logger.error('Customer anonymization failed', error instanceof Error ? error : undefined, {
      customer_id: req.params.customerId,
      service: (req as any).serviceName || 'unknown',
    });

    if (error.message?.includes('not found')) {
      res.status(404).json({
        success: false,
        error: {
          message: error.message,
          code: 'NOT_FOUND',
        },
      });
      return;
    }

    if (error.message?.includes('already anonymized')) {
      res.status(409).json({
        success: false,
        error: {
          message: error.message,
          code: 'CONFLICT',
        },
      });
      return;
    }

    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to anonymize customer',
        code: 'INTERNAL_ERROR',
      },
    });
  }
}

/**
 * POST /api/internal/gdpr/anonymize-by-clerk/:clerkUserId
 * Anonymize customer by Clerk user ID
 */
export async function anonymizeCustomerByClerkUserId(req: Request, res: Response): Promise<void> {
  try {
    const { clerkUserId } = req.params;
    const { reason, request_id } = req.body;

    if (!clerkUserId) {
      res.status(400).json({
        success: false,
        error: {
          message: 'Clerk User ID is required',
          code: 'VALIDATION_ERROR',
        },
      });
      return;
    }

    if (!reason) {
      res.status(400).json({
        success: false,
        error: {
          message: 'Reason is required',
          code: 'VALIDATION_ERROR',
        },
      });
      return;
    }

    const result = await gdprService.anonymizeCustomerByClerkUserId(
      clerkUserId,
      reason,
      request_id
    );

    if (!result) {
      res.status(404).json({
        success: false,
        error: {
          message: 'Customer not found for this Clerk user ID',
          code: 'NOT_FOUND',
        },
      });
      return;
    }

    logger.info('Customer anonymized by Clerk ID', {
      clerk_user_id: clerkUserId,
      customer_id: result.customer_id,
      request_id,
      service: (req as any).serviceName || 'unknown',
    });

    res.status(200).json(result);
  } catch (error: any) {
    logger.error(
      'Customer anonymization by Clerk ID failed',
      error instanceof Error ? error : undefined,
      {
        clerk_user_id: req.params.clerkUserId,
        service: (req as any).serviceName || 'unknown',
      }
    );

    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to anonymize customer',
        code: 'INTERNAL_ERROR',
      },
    });
  }
}

/**
 * GET /api/internal/gdpr/data-portability/:customerId
 * Export data in different formats for data portability (Art. 20 DSGVO)
 */
export async function exportDataPortability(req: Request, res: Response): Promise<void> {
  try {
    const { customerId } = req.params;
    const format = (req.query.format as 'json' | 'csv' | 'xml') || 'json';

    if (!customerId) {
      res.status(400).json({
        success: false,
        error: {
          message: 'Customer ID is required',
          code: 'VALIDATION_ERROR',
        },
      });
      return;
    }

    if (!['json', 'csv', 'xml'].includes(format)) {
      res.status(400).json({
        success: false,
        error: {
          message: 'Invalid format. Supported formats: json, csv, xml',
          code: 'VALIDATION_ERROR',
        },
      });
      return;
    }

    const exportData = await gdprService.exportDataPortability(customerId, format);

    // Set appropriate content type
    const contentType = {
      json: 'application/json',
      csv: 'text/csv',
      xml: 'application/xml',
    }[format];

    res.setHeader('Content-Type', contentType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="gdpr-export-${customerId}.${format}"`
    );

    logger.info('GDPR data portability export completed', {
      customer_id: customerId,
      format,
      service: (req as any).serviceName || 'unknown',
    });

    res.status(200).send(exportData);
  } catch (error: any) {
    logger.error(
      'GDPR data portability export failed',
      error instanceof Error ? error : undefined,
      {
        customer_id: req.params.customerId,
        format: req.query.format,
        service: (req as any).serviceName || 'unknown',
      }
    );

    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to export data',
        code: 'INTERNAL_ERROR',
      },
    });
  }
}

/**
 * GET /api/internal/gdpr/data-portability-by-clerk/:clerkUserId
 * Export data by Clerk user ID in different formats
 */
export async function exportDataPortabilityByClerkUserId(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const { clerkUserId } = req.params;
    const format = (req.query.format as 'json' | 'csv' | 'xml') || 'json';

    if (!clerkUserId) {
      res.status(400).json({
        success: false,
        error: {
          message: 'Clerk User ID is required',
          code: 'VALIDATION_ERROR',
        },
      });
      return;
    }

    if (!['json', 'csv', 'xml'].includes(format)) {
      res.status(400).json({
        success: false,
        error: {
          message: 'Invalid format. Supported formats: json, csv, xml',
          code: 'VALIDATION_ERROR',
        },
      });
      return;
    }

    const customerId =
      await customerClerkMappingRepository.findCustomerIdByClerkUserId(clerkUserId);

    if (!customerId) {
      res.status(404).json({
        success: false,
        error: {
          message: 'Customer not found for this Clerk user ID',
          code: 'NOT_FOUND',
        },
      });
      return;
    }

    const exportData = await gdprService.exportDataPortability(customerId, format);

    // Set appropriate content type
    const contentType = {
      json: 'application/json',
      csv: 'text/csv',
      xml: 'application/xml',
    }[format];

    res.setHeader('Content-Type', contentType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="gdpr-export-${clerkUserId}.${format}"`
    );

    logger.info('GDPR data portability export by Clerk ID completed', {
      clerk_user_id: clerkUserId,
      customer_id: customerId,
      format,
      service: (req as any).serviceName || 'unknown',
    });

    res.status(200).send(exportData);
  } catch (error: any) {
    logger.error(
      'GDPR data portability export by Clerk ID failed',
      error instanceof Error ? error : undefined,
      {
        clerk_user_id: req.params.clerkUserId,
        format: req.query.format,
        service: (req as any).serviceName || 'unknown',
      }
    );

    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to export data',
        code: 'INTERNAL_ERROR',
      },
    });
  }
}
