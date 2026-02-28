/**
 * Statements Controller
 * Handles HTTP requests for monthly statement endpoints
 * 
 * Provides tenants with:
 * - Monthly statement summaries
 * - Detailed statement data
 * - PDF generation and download
 * - Bulk ZIP export for accountants
 * - CSV export for accounting software
 * - Current month real-time data
 */

import { Request, Response } from 'express';
import { logger } from '../../../infrastructure/logging/logger';
import { statementService, statementPdfService } from '../../../domains/statement/services';
import fs from 'fs';
import archiver from 'archiver';

export class StatementsController {
  /**
   * GET /api/v1/statements
   * Get list of monthly statement summaries for the authenticated tenant
   * Only returns statements since Stripe Connect was linked
   */
  async getStatements(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = (req as any).tenantId;
      if (!tenantId) {
        res.status(403).json({
          success: false,
          error: { message: 'Tenant ID required', code: 'FORBIDDEN' },
        });
        return;
      }

      const limit = parseInt(req.query.limit as string) || 12;
      const summaries = await statementService.getStatementSummaries(tenantId, limit);

      // Filter: Only show statements since Stripe Connect was linked
      const { tenantService } = await import('../../../domains/tenant/services');
      const tenant = await tenantService.getTenantById(tenantId);
      
      if (tenant?.stripe_connected_account_id && tenant.updated_at) {
        const onboardingDate = new Date(tenant.updated_at);
        const onboardingYear = onboardingDate.getFullYear();
        const onboardingMonth = onboardingDate.getMonth() + 1; // getMonth() is 0-based
        
        const filtered = summaries.filter((summary) => {
          const [year, month] = summary.period.split('-').map(Number);
          // Show statement if it's in the onboarding month or later
          if (year > onboardingYear) return true;
          if (year === onboardingYear && month >= onboardingMonth) return true;
          return false;
        });

        res.status(200).json({
          success: true,
          data: filtered,
        });
      } else {
        // No Stripe account linked - return empty array (no statements before Stripe)
        res.status(200).json({
          success: true,
          data: [],
        });
      }
    } catch (error: any) {
      logger.error('Error getting statements', { error: error.message });
      res.status(500).json({
        success: false,
        error: { message: 'Failed to get statements', code: 'INTERNAL_ERROR' },
      });
    }
  }

  /**
   * GET /api/v1/statements/current
   * Get current month statement data (real-time)
   */
  async getCurrentMonth(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = (req as any).tenantId;
      if (!tenantId) {
        res.status(403).json({
          success: false,
          error: { message: 'Tenant ID required', code: 'FORBIDDEN' },
        });
        return;
      }

      const data = await statementService.getCurrentMonthData(tenantId);

      res.status(200).json({
        success: true,
        data: {
          ...data,
          fee_rate: '3,9% + 0,50€ min',
          currency: 'EUR',
        },
      });
    } catch (error: any) {
      logger.error('Error getting current month data', { error: error.message });
      res.status(500).json({
        success: false,
        error: { message: 'Failed to get current month data', code: 'INTERNAL_ERROR' },
      });
    }
  }

  /**
   * GET /api/v1/statements/:year/:month
   * Get detailed statement for a specific month
   */
  async getStatement(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = (req as any).tenantId;
      if (!tenantId) {
        res.status(403).json({
          success: false,
          error: { message: 'Tenant ID required', code: 'FORBIDDEN' },
        });
        return;
      }

      const year = parseInt(req.params.year);
      const month = parseInt(req.params.month);

      if (isNaN(year) || isNaN(month) || month < 1 || month > 12) {
        res.status(400).json({
          success: false,
          error: { message: 'Invalid year or month', code: 'VALIDATION_ERROR' },
        });
        return;
      }

      const statement = await statementService.generateStatement({
        tenant_id: tenantId,
        year,
        month,
      });

      const transactions = await statementService.getTransactionsForPeriod(
        tenantId,
        statement.period_start,
        statement.period_end
      );

      res.status(200).json({
        success: true,
        data: {
          statement,
          transactions,
          fee_info: {
            rate: '3.9%',
            minimum: '0.50€',
            description: 'Zahlungsgebühr (all-inclusive)',
          },
        },
      });
    } catch (error: any) {
      logger.error('Error getting statement', { error: error.message });
      res.status(500).json({
        success: false,
        error: { message: 'Failed to get statement', code: 'INTERNAL_ERROR' },
      });
    }
  }

  /**
   * GET /api/v1/statements/:year/:month/pdf
   * Generate and download statement PDF
   */
  async downloadStatementPdf(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = (req as any).tenantId;
      if (!tenantId) {
        res.status(403).json({
          success: false,
          error: { message: 'Tenant ID required', code: 'FORBIDDEN' },
        });
        return;
      }

      const year = parseInt(req.params.year);
      const month = parseInt(req.params.month);

      if (isNaN(year) || isNaN(month) || month < 1 || month > 12) {
        res.status(400).json({
          success: false,
          error: { message: 'Invalid year or month', code: 'VALIDATION_ERROR' },
        });
        return;
      }

      // Check if date is in the future
      const now = new Date();
      const requestedDate = new Date(year, month - 1, 1);
      if (requestedDate > now) {
        res.status(400).json({
          success: false,
          error: { message: 'Cannot generate PDF for future months', code: 'VALIDATION_ERROR' },
        });
        return;
      }

      // Check if tenant has Stripe connected and if this month is after onboarding
      const { tenantService } = await import('../../../domains/tenant/services');
      const tenant = await tenantService.getTenantById(tenantId);
      
      if (tenant?.stripe_connected_account_id && tenant.updated_at) {
        const onboardingDate = new Date(tenant.updated_at);
        const onboardingYear = onboardingDate.getFullYear();
        const onboardingMonth = onboardingDate.getMonth() + 1;
        
        // Check if requested month is before onboarding
        if (year < onboardingYear || (year === onboardingYear && month < onboardingMonth)) {
          res.status(404).json({
            success: false,
            error: { 
              message: 'Statement not available for period before Stripe Connect was linked', 
              code: 'NOT_FOUND' 
            },
          });
          return;
        }
      } else {
        // No Stripe account - no statements available
        res.status(404).json({
          success: false,
          error: { 
            message: 'No statements available. Please connect Stripe first.', 
            code: 'NO_STRIPE_ACCOUNT' 
          },
        });
        return;
      }

      // Generate statement
      const statement = await statementService.generateStatement({
        tenant_id: tenantId,
        year,
        month,
      });

      // Get transactions
      const transactions = await statementService.getTransactionsForPeriod(
        tenantId,
        statement.period_start,
        statement.period_end
      );

      // Check if there are any transactions
      if (transactions.length === 0) {
        res.status(404).json({
          success: false,
          error: { 
            message: 'No transactions found for this period', 
            code: 'NO_DATA' 
          },
        });
        return;
      }

      // Generate PDF
      const pdfPath = await statementPdfService.generateStatementPdf(statement, transactions);

      // Check if PDF file exists
      if (!fs.existsSync(pdfPath)) {
        logger.error('PDF file not found after generation', { pdfPath, tenantId, year, month });
        res.status(500).json({
          success: false,
          error: { message: 'PDF generation failed', code: 'INTERNAL_ERROR' },
        });
        return;
      }

      // Send PDF
      const monthStr = String(month).padStart(2, '0');
      const filename = `Monatsabrechnung_${year}-${monthStr}.pdf`;

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

      const fileStream = fs.createReadStream(pdfPath);
      fileStream.pipe(res);

      fileStream.on('error', (err) => {
        logger.error('Error streaming PDF file', { error: err.message, pdfPath });
        if (!res.headersSent) {
          res.status(500).json({
            success: false,
            error: { message: 'Failed to stream PDF', code: 'INTERNAL_ERROR' },
          });
        }
      });

      fileStream.on('end', () => {
        // Optionally clean up the file after sending
        // fs.unlinkSync(pdfPath);
      });
    } catch (error: any) {
      logger.error('Error generating statement PDF', { error: error.message, stack: error.stack });
      if (!res.headersSent) {
        res.status(500).json({
          success: false,
          error: { message: 'Failed to generate PDF', code: 'INTERNAL_ERROR' },
        });
      }
    }
  }

  /**
   * GET /api/v1/statements/fee-calculator
   * Calculate fee for a given amount (for transparency)
   */
  async calculateFee(req: Request, res: Response): Promise<void> {
    try {
      const amount = parseFloat(req.query.amount as string);

      if (isNaN(amount) || amount <= 0) {
        res.status(400).json({
          success: false,
          error: { message: 'Valid amount required', code: 'VALIDATION_ERROR' },
        });
        return;
      }

      const breakdown = statementService.calculateFeeBreakdown(amount);

      res.status(200).json({
        success: true,
        data: {
          input_amount: amount,
          fee: breakdown.calculated_amount,
          net_amount: amount - breakdown.calculated_amount,
          breakdown,
          currency: 'EUR',
        },
      });
    } catch (error: any) {
      logger.error('Error calculating fee', { error: error.message });
      res.status(500).json({
        success: false,
        error: { message: 'Failed to calculate fee', code: 'INTERNAL_ERROR' },
      });
    }
  }

  /**
   * GET /api/v1/statements/export/zip
   * Download all statements as ZIP file (for accountants)
   */
  async exportStatementsZip(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = (req as any).tenantId;
      if (!tenantId) {
        res.status(403).json({
          success: false,
          error: { message: 'Tenant ID required', code: 'FORBIDDEN' },
        });
        return;
      }

      // Get all statement summaries
      const summaries = await statementService.getStatementSummaries(tenantId, 24);
      
      // Filter to only months with transactions
      const statementsWithData = summaries.filter(s => s.transaction_count > 0);

      // Set up ZIP response
      const currentYear = new Date().getFullYear();
      const filename = `MOJO_Abrechnungen_${currentYear}.zip`;
      
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

      // Create archive
      const archive = archiver('zip', { zlib: { level: 9 } });
      archive.pipe(res);

      // If no statements, return empty ZIP with info file
      if (statementsWithData.length === 0) {
        archive.append('Keine Abrechnungen verfügbar.\n\nNo statements available.', { name: 'INFO.txt' });
        await archive.finalize();
        logger.info('Empty statements ZIP exported', { tenantId });
        return;
      }

      // Generate and add PDFs
      for (const summary of statementsWithData) {
        const [year, month] = summary.period.split('-').map(Number);
        
        try {
          const statement = await statementService.generateStatement({
            tenant_id: tenantId,
            year,
            month,
          });

          const transactions = await statementService.getTransactionsForPeriod(
            tenantId,
            statement.period_start,
            statement.period_end
          );

          const pdfPath = await statementPdfService.generateStatementPdf(statement, transactions);
          
          const pdfFilename = `Monatsabrechnung_${year}-${String(month).padStart(2, '0')}.pdf`;
          archive.file(pdfPath, { name: pdfFilename });
        } catch (err: any) {
          logger.warn('Failed to generate PDF for period', { period: summary.period, error: err.message });
          // Continue with other statements
        }
      }

      await archive.finalize();

      logger.info('Statements ZIP exported', { tenantId, count: statementsWithData.length });
    } catch (error: any) {
      logger.error('Error exporting statements ZIP', { error: error.message });
      if (!res.headersSent) {
        res.status(500).json({
          success: false,
          error: { message: 'Failed to export statements', code: 'INTERNAL_ERROR' },
        });
      }
    }
  }

  /**
   * GET /api/v1/statements/export/csv
   * Export all statements as CSV file (for accounting software)
   */
  async exportStatementsCsv(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = (req as any).tenantId;
      if (!tenantId) {
        res.status(403).json({
          success: false,
          error: { message: 'Tenant ID required', code: 'FORBIDDEN' },
        });
        return;
      }

      // Get all statement summaries
      const summaries = await statementService.getStatementSummaries(tenantId, 24);
      
      // Filter to only months with transactions
      const statementsWithData = summaries.filter(s => s.transaction_count > 0);

      // Generate CSV content (DATEV-compatible format with semicolon separator)
      const csvHeader = 'Periode;Monat;Jahr;Bruttoumsatz;Gebuehren;Nettobetrag;Transaktionen;Waehrung\n';
      const csvRows = statementsWithData.length > 0
        ? statementsWithData
            .sort((a, b) => a.period.localeCompare(b.period)) // Chronological order
            .map(s => {
              const [year] = s.period.split('-');
              return [
                s.period,
                s.period_display,
                year,
                s.gross_revenue.toFixed(2).replace('.', ','), // German decimal format
                s.platform_fee_total.toFixed(2).replace('.', ','),
                s.net_payout.toFixed(2).replace('.', ','),
                s.transaction_count,
                'EUR',
              ].join(';');
            })
            .join('\n')
        : '';

      const csvContent = csvHeader + csvRows;

      // Set up CSV response
      const currentYear = new Date().getFullYear();
      const filename = `MOJO_Abrechnungen_${currentYear}.csv`;
      
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      // Send with BOM for Excel compatibility
      res.send('\uFEFF' + csvContent);

      logger.info('Statements CSV exported', { tenantId, count: statementsWithData.length });
    } catch (error: any) {
      logger.error('Error exporting statements CSV', { error: error.message });
      res.status(500).json({
        success: false,
        error: { message: 'Failed to export statements', code: 'INTERNAL_ERROR' },
      });
    }
  }
}

export const statementsController = new StatementsController();

