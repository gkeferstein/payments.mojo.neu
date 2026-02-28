/**
 * Invoice Templates Controller
 * Handles HTTP requests for invoice template endpoints
 */

import { Request, Response } from 'express';
import { invoiceTemplateService } from '../../../domains/invoice/services';
import { InvoiceTemplateType } from '../../../domains/invoice/models';
import { logger } from '../../../infrastructure/logging/logger';
import { auditLogService } from '../../../infrastructure/audit';
import { pdfService } from '../../../domains/invoice/services/pdf.service';
// import { invoiceService } from '../../../domains/invoice/services'; // Not used currently
import { InvoiceType } from '../../../domains/invoice/models';

export class InvoiceTemplatesController {
  /**
   * GET /api/v1/invoice-templates
   * List all templates
   */
  async listTemplates(req: Request, res: Response): Promise<void> {
    try {
      const type = req.query.type as string;

      const templates = await invoiceTemplateService.getAllTemplates(
        type ? (type as InvoiceTemplateType) : undefined
      );

      res.status(200).json({
        success: true,
        data: templates,
      });
    } catch (error: any) {
      logger.error('Error listing invoice templates', {
        error: error.message,
        stack: error.stack,
      });
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to list invoice templates',
          code: 'TEMPLATES_LIST_FAILED',
        },
      });
    }
  }

  /**
   * GET /api/v1/invoice-templates/:id
   * Get template by ID
   */
  async getTemplateById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      const template = await invoiceTemplateService.getTemplateById(id);

      if (!template) {
        res.status(404).json({
          success: false,
          error: {
            message: `Template ${id} not found`,
            code: 'TEMPLATE_NOT_FOUND',
          },
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: template,
      });
    } catch (error: any) {
      logger.error('Error getting invoice template', {
        error: error.message,
        stack: error.stack,
        templateId: req.params.id,
      });
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to get invoice template',
          code: 'TEMPLATE_GET_FAILED',
        },
      });
    }
  }

  /**
   * GET /api/v1/invoice-templates/default/:type
   * Get default template for type
   */
  async getDefaultTemplate(req: Request, res: Response): Promise<void> {
    try {
      const { type } = req.params;

      if (!type || (type !== 'standard' && type !== 'credit_note')) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Invalid template type. Must be "standard" or "credit_note"',
            code: 'INVALID_TEMPLATE_TYPE',
          },
        });
        return;
      }

      const template = await invoiceTemplateService.getTemplate(type as InvoiceTemplateType);

      if (!template) {
        res.status(404).json({
          success: false,
          error: {
            message: `No default template found for type ${type}`,
            code: 'TEMPLATE_NOT_FOUND',
          },
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: template,
      });
    } catch (error: any) {
      logger.error('Error getting default template', {
        error: error.message,
        stack: error.stack,
        type: req.params.type,
      });
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to get default template',
          code: 'TEMPLATE_GET_FAILED',
        },
      });
    }
  }

  /**
   * POST /api/v1/invoice-templates
   * Create a new template
   */
  async createTemplate(req: Request, res: Response): Promise<void> {
    try {
      const input = req.body;
      const apiKeyInfo = (req as any).apiKeyInfo;

      const template = await invoiceTemplateService.createTemplate(input);

      // Audit log
      const changedBy = apiKeyInfo ? `api_key:${apiKeyInfo.name || apiKeyInfo.id}` : 'system';
      const requestId = (req as any).requestId;
      await auditLogService.log({
        entity_type: 'invoice',
        entity_id: template.id,
        action: 'create',
        changed_by: changedBy,
        change_reason: 'Invoice template created',
        request_id: requestId,
        metadata: {
          template_name: template.name,
          template_type: template.type,
          ip: req.ip,
        },
      });

      res.status(201).json({
        success: true,
        data: template,
      });
    } catch (error: any) {
      logger.error('Error creating invoice template', {
        error: error.message,
        stack: error.stack,
      });

      const statusCode = error.message.includes('validation failed') ? 400 : 500;

      res.status(statusCode).json({
        success: false,
        error: {
          message: error.message || 'Failed to create invoice template',
          code: 'TEMPLATE_CREATE_FAILED',
        },
      });
    }
  }

  /**
   * PUT /api/v1/invoice-templates/:id
   * Update template
   */
  async updateTemplate(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const input = req.body;
      const apiKeyInfo = (req as any).apiKeyInfo;

      const template = await invoiceTemplateService.updateTemplate(id, input);

      // Audit log
      const changedBy = apiKeyInfo ? `api_key:${apiKeyInfo.name || apiKeyInfo.id}` : 'system';
      const requestId = (req as any).requestId;
      await auditLogService.log({
        entity_type: 'invoice',
        entity_id: template.id,
        action: 'update',
        field_name: 'template',
        changed_by: changedBy,
        change_reason: 'Invoice template updated',
        request_id: requestId,
        metadata: {
          template_name: template.name,
          template_type: template.type,
          ip: req.ip,
        },
      });

      res.status(200).json({
        success: true,
        data: template,
      });
    } catch (error: any) {
      logger.error('Error updating invoice template', {
        error: error.message,
        stack: error.stack,
        templateId: req.params.id,
      });

      const statusCode = error.message.includes('not found')
        ? 404
        : error.message.includes('validation failed')
          ? 400
          : 500;

      res.status(statusCode).json({
        success: false,
        error: {
          message: error.message || 'Failed to update invoice template',
          code: 'TEMPLATE_UPDATE_FAILED',
        },
      });
    }
  }

  /**
   * DELETE /api/v1/invoice-templates/:id
   * Delete template
   */
  async deleteTemplate(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const apiKeyInfo = (req as any).apiKeyInfo;

      const deleted = await invoiceTemplateService.deleteTemplate(id);

      if (!deleted) {
        res.status(404).json({
          success: false,
          error: {
            message: `Template ${id} not found`,
            code: 'TEMPLATE_NOT_FOUND',
          },
        });
        return;
      }

      // Audit log
      const changedBy = apiKeyInfo ? `api_key:${apiKeyInfo.name || apiKeyInfo.id}` : 'system';
      const requestId = (req as any).requestId;
      await auditLogService.log({
        entity_type: 'invoice',
        entity_id: id,
        action: 'delete',
        changed_by: changedBy,
        change_reason: 'Invoice template deleted',
        request_id: requestId,
        metadata: {
          template_id: id,
          ip: req.ip,
        },
      });

      res.status(200).json({
        success: true,
        message: 'Template deleted successfully',
      });
    } catch (error: any) {
      logger.error('Error deleting invoice template', {
        error: error.message,
        stack: error.stack,
        templateId: req.params.id,
      });
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to delete invoice template',
          code: 'TEMPLATE_DELETE_FAILED',
        },
      });
    }
  }

  /**
   * POST /api/v1/invoice-templates/:id/preview
   * Preview template with dummy data (returns PDF)
   */
  async previewTemplate(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      const template = await invoiceTemplateService.getTemplateById(id);

      if (!template) {
        res.status(404).json({
          success: false,
          error: {
            message: `Template ${id} not found`,
            code: 'TEMPLATE_NOT_FOUND',
          },
        });
        return;
      }

      // Create a dummy invoice for preview
      const dummyInvoice = this.createDummyInvoice(template.type);

      // Generate PDF directly using pdfkit (no HTML conversion)
      const pdfPath = await pdfService.generateInvoicePdf(dummyInvoice);

      // Read PDF file and send
      const pdfBuffer = await pdfService.readPdfBuffer(pdfPath);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="preview_${template.name}.pdf"`);
      res.send(pdfBuffer);
    } catch (error: any) {
      logger.error('Error previewing invoice template', {
        error: error.message,
        stack: error.stack,
        templateId: req.params.id,
      });
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to preview invoice template',
          code: 'TEMPLATE_PREVIEW_FAILED',
        },
      });
    }
  }

  /**
   * Create dummy invoice for preview
   */
  private createDummyInvoice(type: InvoiceTemplateType): any {
    return {
      id: 'preview-invoice-id',
      order_id: 'preview-order-id',
      invoice_number: 'INV-2024-PREVIEW',
      type:
        type === InvoiceTemplateType.CREDIT_NOTE ? InvoiceType.CREDIT_NOTE : InvoiceType.STANDARD,
      status: 'issued',
      customer_snapshot: {
        name: 'Max Mustermann',
        first_name: 'Max',
        last_name: 'Mustermann',
        company: 'Musterfirma GmbH',
        email: 'max.mustermann@example.com',
        phone: '+49 123 456789',
        address_line1: 'Musterstraße 123',
        city: 'Berlin',
        postal_code: '10115',
        country: 'DE',
        vat_number: 'DE123456789',
      },
      invoice_items: [
        {
          name: 'Produkt 1',
          sku: 'SKU001',
          description: 'Beschreibung für Produkt 1',
          quantity: 2,
          unit_price: 49.99,
          total_price: 99.98,
          tax_rate: 0.19,
          tax_amount: 18.9962,
        },
        {
          name: 'Produkt 2',
          sku: 'SKU002',
          description: 'Beschreibung für Produkt 2',
          quantity: 1,
          unit_price: 129.99,
          total_price: 129.99,
          tax_rate: 0.19,
          tax_amount: 24.6981,
        },
      ],
      subtotal: 229.97,
      tax_total: 43.6943,
      shipping_total: 5.99,
      discount_total: 0,
      grand_total: 279.6543,
      currency: 'EUR',
      issued_at: new Date(),
      metadata: {},
    };
  }
}

export const invoiceTemplatesController = new InvoiceTemplatesController();
