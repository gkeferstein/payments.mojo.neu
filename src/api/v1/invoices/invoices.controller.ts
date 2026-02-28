/**
 * Invoices Controller
 * Handles HTTP requests for invoice endpoints
 */

import { Request, Response } from 'express';
import { PDFDocument } from 'pdf-lib';
import { invoiceService } from '../../../domains/invoice/services/invoice.service';
import { datevExportService } from '../../../domains/invoice/services/datev-export.service';
import { pdfService } from '../../../domains/invoice/services/pdf.service';
import { InvoiceStatus, InvoiceType } from '../../../domains/invoice/models';
import { logger } from '../../../infrastructure/logging/logger';
import { escapeCsvValue } from '../../../utils/database-helpers';
import { extractTenantId, isPlatformAdmin } from '../../../utils/request-helpers';
import { validationErrorResponse } from '../../../utils/response-helpers';
import {
  ListInvoicesQuery,
  ExportInvoicesQuery,
  ExportDatevQuery,
  ExportAllPdfQuery,
} from './invoices.schemas';

export class InvoicesController {
  /**
   * GET /api/v1/invoices
   * List all invoices (with tenant isolation)
   */
  async listInvoices(req: Request, res: Response): Promise<void> {
    let tenantId: string | undefined;
    try {
      tenantId = extractTenantId(req);
      const isAdmin = isPlatformAdmin(req);
      const activeTenant = (req as any).activeTenant;
      
      // If tenantId is not set but we have activeTenant, try to resolve tenant
      if (!tenantId && activeTenant && !isAdmin) {
        // Try to find tenant by Clerk Org ID
        if (activeTenant.clerkOrgId) {
          try {
            const { tenantService } = await import('../../../domains/tenant/services');
            const tenant = await tenantService.getTenantByClerkOrgId(activeTenant.clerkOrgId);
            if (tenant) {
              tenantId = tenant.id;
              (req as any).tenantId = tenantId;
            } else {
              logger.warn('Tenant not found for Clerk Org ID in invoices endpoint', {
                clerkOrgId: activeTenant.clerkOrgId,
                activeTenant,
              });
            }
          } catch (error: any) {
            logger.error('Failed to resolve tenant for invoices', {
              error: error.message,
              stack: error.stack,
              clerkOrgId: activeTenant.clerkOrgId,
              activeTenant,
            });
            // Don't throw - let it fall through to 403 response
          }
        }
      }
      
      // Enforce tenant isolation for non-platform-admin users
      if (!isAdmin && !tenantId) {
        res.status(403).json({
          success: false,
          error: {
            message: 'Tenant ID required. Only platform admins can list all invoices.',
            code: 'MISSING_TENANT_ID',
          },
        });
        return;
      }

      // Query params are already validated by Zod middleware
      const queryParams = req.query as unknown as ListInvoicesQuery;
      const { status, type, order_id, from_date, to_date, limit, offset } = queryParams;

      const filters: {
        status?: InvoiceStatus;
        type?: InvoiceType;
        order_id?: string;
        from_date?: Date;
        to_date?: Date;
        limit?: number;
        offset?: number;
      } = {};
      
      if (status) filters.status = status;
      if (type) filters.type = type;
      if (order_id) filters.order_id = order_id;
      
      // Dates are validated as ISO 8601 strings by Zod, convert to Date objects
      if (from_date) {
        filters.from_date = new Date(from_date);
      }
      if (to_date) {
        filters.to_date = new Date(to_date);
      }
      
      // Date range is validated by Zod schema refinement
      if (limit) filters.limit = limit;
      if (offset !== undefined) filters.offset = offset;

      const invoices = await invoiceService.listInvoices(filters, tenantId);

      res.status(200).json({
        success: true,
        data: invoices,
        meta: {
          count: invoices.length,
          filters: { status, type, order_id, from_date, to_date },
        },
      });
    } catch (error: any) {
      logger.error('Error listing invoices', { error: error.message, tenantId: extractTenantId(req) });
      res.status(500).json({ success: false, error: { message: 'Failed to list invoices', code: 'INTERNAL_ERROR' } });
    }
  }

  /**
   * GET /api/v1/invoices/:id
   * Get invoice by ID (tenant isolation via Repository WHERE clause)
   */
  async getInvoiceById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const tenantId = extractTenantId(req);
      const isAdmin = isPlatformAdmin(req);

      if (!isAdmin && !tenantId) {
        return validationErrorResponse(res, 'Tenant ID required. Only platform admins can access any invoice.');
      }

      // Repository filtert bereits nach tenantId - keine redundante Prüfung nötig
      const invoice = await invoiceService.getInvoiceById(id, tenantId);
      if (!invoice) {
        res.status(404).json({ success: false, error: { message: 'Invoice not found', code: 'NOT_FOUND' } });
        return;
      }

      res.status(200).json({ success: true, data: invoice });
    } catch (error: any) {
      logger.error('Error getting invoice', { error: error.message, invoiceId: req.params.id, tenantId: extractTenantId(req) });
      res.status(500).json({ success: false, error: { message: 'Failed to get invoice', code: 'INTERNAL_ERROR' } });
    }
  }

  /**
   * GET /api/v1/invoices/order/:orderId
   * Get invoices for a specific order (with tenant isolation)
   */
  async getInvoicesByOrderId(req: Request, res: Response): Promise<void> {
    try {
      const { orderId } = req.params;
      const tenantId = extractTenantId(req);
      const isAdmin = isPlatformAdmin(req);

      // Enforce tenant isolation for non-platform-admin users
      if (!isAdmin && !tenantId) {
        res.status(403).json({
          success: false,
          error: {
            message: 'Tenant ID required. Only platform admins can access any order invoices.',
            code: 'MISSING_TENANT_ID',
          },
        });
        return;
      }

      const invoices = await invoiceService.getInvoicesByOrderId(orderId, tenantId);

      res.status(200).json({
        success: true,
        data: invoices,
      });
    } catch (error: any) {
      logger.error('Error getting invoices for order', {
        error: error.message,
        stack: error.stack,
        orderId: req.params.orderId,
        tenantId: extractTenantId(req),
      });
      res.status(500).json({
        success: false,
        error: { message: 'Failed to get invoices', code: 'INTERNAL_ERROR' },
      });
    }
  }

  /**
   * GET /api/v1/invoices/:id/pdf
   * Download invoice as PDF (tenant isolation via Repository)
   */
  async downloadInvoicePdf(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const tenantId = extractTenantId(req);
      const isAdmin = isPlatformAdmin(req);

      if (!isAdmin && !tenantId) {
        res.status(403).json({ success: false, error: { message: 'Tenant ID required.', code: 'MISSING_TENANT_ID' } });
        return;
      }

      const invoice = await invoiceService.getInvoiceById(id, tenantId);
      if (!invoice) {
        res.status(404).json({ success: false, error: { message: 'Invoice not found', code: 'NOT_FOUND' } });
        return;
      }

      // Generate PDF if not exists
      if (!invoice.pdf_path) {
        try {
          invoice.pdf_path = await pdfService.generateInvoicePdf(invoice);
        } catch (pdfError: any) {
          logger.error('Failed to generate PDF', { invoiceId: id, error: pdfError.message });
          res.status(500).json({ success: false, error: { message: 'Failed to generate PDF', code: 'PDF_GENERATION_ERROR' } });
          return;
        }
      }

      const pdfBuffer = await pdfService.readPdfBuffer(invoice.pdf_path);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${invoice.invoice_number || 'invoice'}.pdf"`);
      res.send(pdfBuffer);
    } catch (error: any) {
      logger.error('Error downloading invoice PDF', { error: error.message, invoiceId: req.params.id });
      res.status(500).json({ success: false, error: { message: 'Failed to download invoice PDF', code: 'INTERNAL_ERROR' } });
    }
  }

  /**
   * GET /api/v1/invoices/export
   * Export invoices as CSV (with tenant isolation and CSV injection protection)
   */
  async exportInvoices(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = extractTenantId(req);
      const isAdmin = isPlatformAdmin(req);
      
      // Enforce tenant isolation for non-platform-admin users
      if (!isAdmin && !tenantId) {
        res.status(403).json({
          success: false,
          error: {
            message: 'Tenant ID required. Only platform admins can export all invoices.',
            code: 'MISSING_TENANT_ID',
          },
        });
        return;
      }

      // Query params are already validated by Zod middleware
      const queryParams = req.query as unknown as ExportInvoicesQuery;
      const { status, from_date, to_date } = queryParams;

      const filters: {
        status?: InvoiceStatus;
        from_date?: Date;
        to_date?: Date;
      } = {};
      
      if (status) filters.status = status;
      
      // Dates are validated as ISO 8601 strings by Zod, convert to Date objects
      if (from_date) {
        filters.from_date = new Date(from_date);
      }
      if (to_date) {
        filters.to_date = new Date(to_date);
      }
      
      // Date range is validated by Zod schema refinement (if implemented)

      const invoices = await invoiceService.listInvoices(filters, tenantId);

      // Generate CSV with proper escaping to prevent CSV injection
      const csvHeader =
        'Invoice Number,Type,Status,Order ID,Grand Total,Currency,Issued At,Created At\n';
      const csvRows = invoices
        .map(
          (inv) =>
            `${escapeCsvValue(inv.invoice_number || '')},${escapeCsvValue(inv.type)},${escapeCsvValue(inv.status)},${escapeCsvValue(inv.order_id)},${escapeCsvValue(inv.grand_total)},${escapeCsvValue(inv.currency)},${escapeCsvValue(inv.issued_at ? new Date(inv.issued_at).toISOString() : '')},${escapeCsvValue(inv.created_at ? new Date(inv.created_at).toISOString() : '')}`
        )
        .join('\n');

      const csv = csvHeader + csvRows;

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="invoices_export_${new Date().toISOString().split('T')[0]}.csv"`
      );
      res.send(csv);
    } catch (error: any) {
      logger.error('Error exporting invoices', { 
        error: error.message,
        stack: error.stack,
        tenantId: extractTenantId(req),
      });
      res.status(500).json({
        success: false,
        error: { message: 'Failed to export invoices', code: 'INTERNAL_ERROR' },
      });
    }
  }

  /**
   * GET /api/v1/invoices/export/datev
   * Export invoices as DATEV XML format (with tenant isolation and security)
   */
  async exportDatev(req: Request, res: Response): Promise<void> {
    try {
      // Query params are already validated by Zod middleware
      const queryParams = req.query as unknown as ExportDatevQuery;
      const { from_date, to_date, tenant_id } = queryParams;
      const isAdmin = isPlatformAdmin(req);

      // Determine tenant ID: use tenant_id from request context (not query param for security)
      // Only platform admins can specify tenant_id via query param
      let tenantId: string | undefined = extractTenantId(req);
      
      if (isAdmin && tenant_id) {
        // Platform admin can export for any tenant via query param
        tenantId = tenant_id;
      } else if (!tenantId) {
        return validationErrorResponse(res, 'tenant_id is required (from authentication context)');
      }

      // Dates are validated as ISO 8601 strings by Zod, convert to Date objects
      const fromDate = new Date(from_date);
      const toDate = new Date(to_date);

      // Date range validation (Zod should ensure from_date <= to_date via refinement if needed)

      // Validate date range is not too large (max 2 years for performance)
      const maxDateRangeMs = 2 * 365 * 24 * 60 * 60 * 1000; // 2 years in milliseconds
      if (toDate.getTime() - fromDate.getTime() > maxDateRangeMs) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Date range cannot exceed 2 years',
            code: 'VALIDATION_ERROR',
          },
        });
        return;
      }

      // Generate DATEV XML
      const xmlBuffer = await datevExportService.exportToDatevXml(tenantId, fromDate, toDate);

      // Set response headers
      res.setHeader('Content-Type', 'application/xml; charset=ISO-8859-1');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="datev_export_${fromDate.toISOString().split('T')[0]}_${toDate.toISOString().split('T')[0]}.xml"`
      );

      logger.info('DATEV export completed', {
        tenant_id: tenantId,
        from_date: fromDate.toISOString(),
        to_date: toDate.toISOString(),
        requested_by: (req as any).userId || 'unknown',
      });

      res.send(xmlBuffer);
    } catch (error: any) {
      logger.error('Error exporting DATEV', {
        error: error.message,
        stack: error.stack,
        tenant_id: extractTenantId(req) || req.query.tenant_id,
        requested_by: (req as any).userId || 'unknown',
      });

      if (error.statusCode) {
        res.status(error.statusCode).json({
          success: false,
          error: {
            message: error.userMessage || error.message,
            code: error.code || 'INTERNAL_ERROR',
          },
        });
      } else {
        res.status(500).json({
          success: false,
          error: {
            message: 'Failed to export DATEV',
            code: 'INTERNAL_ERROR',
          },
        });
      }
    }
  }

  /**
   * GET /api/v1/invoices/export-pdf
   * Export all issued invoices in a date range as combined PDF (with tenant isolation)
   */
  async exportAllPdf(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = extractTenantId(req);
      const isAdmin = isPlatformAdmin(req);
      
      // Enforce tenant isolation for non-platform-admin users
      if (!isAdmin && !tenantId) {
        res.status(403).json({
          success: false,
          error: {
            message: 'Tenant ID required. Only platform admins can export all invoices.',
            code: 'MISSING_TENANT_ID',
          },
        });
        return;
      }

      // Query params are already validated by Zod middleware
      const queryParams = req.query as unknown as ExportAllPdfQuery;
      const { status, from_date, to_date } = queryParams;

      // ✅ KRITISCH: Validierung FRÜH (VOR Datenverarbeitung) - Early Return Pattern
      // KISS: fromDate und toDate sind required - validiere SOFORT
      if (!from_date || !to_date) {
        res.status(400).json({
          success: false,
          error: { message: 'from_date and to_date are required', code: 'VALIDATION_ERROR' },
        });
        return;
      }

      // Dates are validated as ISO 8601 strings by Zod, convert to Date objects
      const fromDate = new Date(from_date);
      const toDate = new Date(to_date);

      // ✅ ZUSÄTZLICHE VALIDIERUNG: fromDate < toDate
      if (fromDate >= toDate) {
        res.status(400).json({
          success: false,
          error: { message: 'from_date must be before to_date', code: 'VALIDATION_ERROR' },
        });
        return;
      }

      // ✅ DATE RANGE LIMIT: Max 2 Jahre (Performance-Schutz)
      const maxDateRangeMs = 2 * 365 * 24 * 60 * 60 * 1000; // 2 Jahre
      if (toDate.getTime() - fromDate.getTime() > maxDateRangeMs) {
        res.status(400).json({
          success: false,
          error: { message: 'Date range must not exceed 2 years', code: 'VALIDATION_ERROR' },
        });
        return;
      }

      const filters: {
        status?: InvoiceStatus;
        from_date?: Date;
        to_date?: Date;
      } = {
        status: status || InvoiceStatus.ISSUED,
        from_date: fromDate, // ✅ Jetzt garantiert nicht undefined (validiert vorher)
        to_date: toDate, // ✅ Jetzt garantiert nicht undefined (validiert vorher)
      };

      const invoices = await invoiceService.listInvoices(filters, tenantId);

      if (invoices.length === 0) {
        res.status(404).json({
          success: false,
          error: { message: 'No issued invoices found in this date range', code: 'NOT_FOUND' },
        });
        return;
      }

      // Create merged PDF
      const mergedPdf = await PDFDocument.create();

      for (const invoice of invoices) {
        try {
          // Generate PDF if not exists
          if (!invoice.pdf_path) {
            const pdfPath = await pdfService.generateInvoicePdf(invoice);
            invoice.pdf_path = pdfPath;
          }

          const pdfBuffer = await pdfService.readPdfBuffer(invoice.pdf_path);
          const pdfDoc = await PDFDocument.load(pdfBuffer);
          const pages = await mergedPdf.copyPages(pdfDoc, pdfDoc.getPageIndices());
          pages.forEach((page: any) => mergedPdf.addPage(page));
        } catch (pdfError: any) {
          logger.warn('Failed to add invoice to merged PDF', {
            invoiceId: invoice.id,
            error: pdfError.message,
          });
          // Continue with other invoices
        }
      }

      const mergedPdfBytes = await mergedPdf.save();

      // ✅ fromDate und toDate sind jetzt garantiert nicht undefined (validiert vorher)
      const fromStr = fromDate.toISOString().split('T')[0];
      const toStr = toDate.toISOString().split('T')[0];

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="invoices_${fromStr}_to_${toStr}.pdf"`
      );
      res.send(Buffer.from(mergedPdfBytes));

      logger.info('Exported combined PDF', { 
        count: invoices.length, 
        from_date: fromDate.toISOString(), 
        to_date: toDate.toISOString(),
        tenantId,
      });
    } catch (error: any) {
      logger.error('Error exporting combined PDF', { 
        error: error.message,
        stack: error.stack,
        tenantId: extractTenantId(req),
      });
      res.status(500).json({
        success: false,
        error: { message: 'Failed to export combined PDF', code: 'INTERNAL_ERROR' },
      });
    }
  }

  /**
   * GET /api/v1/invoices/:id/history
   * Get invoice status history (tenant isolation via Repository)
   */
  async getInvoiceHistory(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const tenantId = extractTenantId(req);
      const isAdmin = isPlatformAdmin(req);

      if (!isAdmin && !tenantId) {
        res.status(403).json({ success: false, error: { message: 'Tenant ID required.', code: 'MISSING_TENANT_ID' } });
        return;
      }

      // Verify invoice exists (Repository filtert nach tenantId)
      const invoice = await invoiceService.getInvoiceById(id, tenantId);
      if (!invoice) {
        res.status(404).json({ success: false, error: { message: 'Invoice not found', code: 'NOT_FOUND' } });
        return;
      }

      const history = await invoiceService.getInvoiceHistory(id);
      res.status(200).json({ success: true, data: history });
    } catch (error: any) {
      logger.error('Error getting invoice history', { error: error.message, invoiceId: req.params.id });
      res.status(500).json({ success: false, error: { message: 'Failed to get invoice history', code: 'INTERNAL_ERROR' } });
    }
  }
}

export const invoicesController = new InvoicesController();
