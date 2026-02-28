/**
 * Invoice Template Service
 * Business logic layer for invoice template operations
 * Handles template rendering with Handlebars and validation
 */

import Handlebars from 'handlebars';
import sanitizeHtml from 'sanitize-html';
import { invoiceTemplateRepository } from '../repositories';
import {
  InvoiceTemplate,
  InvoiceTemplateType,
  CreateInvoiceTemplateInput,
  UpdateInvoiceTemplateInput,
  Invoice,
} from '../models';
import { logger } from '../../../infrastructure/logging/logger';
import {
  NotFoundError,
  BusinessLogicError,
  ErrorCode,
  getUserMessage,
} from '../../../infrastructure/errors';

export class InvoiceTemplateService {
  /**
   * Get template by ID
   */
  async getTemplateById(id: string): Promise<InvoiceTemplate | null> {
    return await invoiceTemplateRepository.findById(id);
  }

  /**
   * Get template by name
   */
  async getTemplateByName(name: string): Promise<InvoiceTemplate | null> {
    return await invoiceTemplateRepository.findByName(name);
  }

  /**
   * Get default template for type, or fallback to any template of that type
   */
  async getTemplate(
    type: InvoiceTemplateType,
    templateName?: string
  ): Promise<InvoiceTemplate | null> {
    // If template name provided, try to find it
    if (templateName) {
      const template = await invoiceTemplateRepository.findByName(templateName);
      if (template && template.type === type) {
        return template;
      }
    }

    // Try to find default template
    const defaultTemplate = await invoiceTemplateRepository.findDefault(type);
    if (defaultTemplate) {
      return defaultTemplate;
    }

    // Fallback: get first template of this type
    const allTemplates = await invoiceTemplateRepository.findAll(type);
    if (allTemplates.length > 0) {
      return allTemplates[0];
    }

    return null;
  }

  /**
   * Render template with invoice data
   */
  renderTemplate(template: InvoiceTemplate, invoice: Invoice): string {
    try {
      // Prepare template data
      const templateData = this.prepareTemplateData(invoice);

      // Compile Handlebars template
      const compiledTemplate = Handlebars.compile(template.html_content);

      // Render template
      const renderedHtml = compiledTemplate(templateData);

      // Sanitize output to prevent XSS (though Handlebars already escapes by default)
      const sanitizedHtml = this.sanitizeHtml(renderedHtml);

      return sanitizedHtml;
    } catch (error: any) {
      logger.error('Error rendering invoice template', {
        error: error.message,
        templateId: template.id,
        invoiceId: invoice.id,
      });
      throw new BusinessLogicError(
        ErrorCode.INVOICE_TEMPLATE_RENDER_FAILED,
        `Failed to render template: ${error.message}`,
        getUserMessage(ErrorCode.INVOICE_TEMPLATE_RENDER_FAILED),
        { templateId: template.id, invoiceId: invoice.id, error: error.message }
      );
    }
  }

  /**
   * Prepare template data from invoice
   */
  private prepareTemplateData(invoice: Invoice): Record<string, any> {
    const customer = invoice.customer_snapshot || {};

    // Format customer name
    let customerName = '';
    if (customer.first_name && customer.last_name) {
      customerName = `${customer.first_name} ${customer.last_name}`;
    } else if (customer.name) {
      customerName = customer.name;
    }

    // Format customer address
    const addressLines: string[] = [];
    if (customer.address_line1) addressLines.push(customer.address_line1);
    if (customer.address_line2) addressLines.push(customer.address_line2);
    if (customer.postal_code || customer.city) {
      const cityLine = [customer.postal_code, customer.city].filter(Boolean).join(' ');
      addressLines.push(cityLine);
    }
    if (customer.country) addressLines.push(customer.country);
    const customerAddress = addressLines.join('\n');

    // Format invoice date
    const invoiceDate = invoice.issued_at
      ? new Date(invoice.issued_at).toLocaleDateString('de-DE')
      : new Date().toLocaleDateString('de-DE');

    // Format currency amounts
    const formatCurrency = (amount: number) => {
      return new Intl.NumberFormat('de-DE', {
        style: 'currency',
        currency: invoice.currency || 'EUR',
      }).format(amount);
    };

    return {
      invoice_number: invoice.invoice_number || '',
      invoice_date: invoiceDate,
      order_id: invoice.order_id,
      customer: {
        name: customerName,
        company: customer.company || '',
        email: customer.email || '',
        phone: customer.phone || '',
        address: customerAddress,
        vat_number: customer.vat_number || '',
        company_tax_id: customer.company_tax_id || '',
        address_line1: customer.address_line1 || '',
        address_line2: customer.address_line2 || '',
        city: customer.city || '',
        postal_code: customer.postal_code || '',
        country: customer.country || '',
      },
      invoice_items: invoice.invoice_items.map((item) => ({
        name: item.name,
        sku: item.sku || '',
        description: item.description || '',
        quantity: item.quantity,
        unit_price: item.unit_price,
        unit_price_formatted: formatCurrency(item.unit_price),
        total_price: item.total_price,
        total_price_formatted: formatCurrency(item.total_price),
        tax_rate: item.tax_rate,
        tax_amount: item.tax_amount,
        tax_amount_formatted: formatCurrency(item.tax_amount),
      })),
      subtotal: invoice.subtotal,
      subtotal_formatted: formatCurrency(invoice.subtotal),
      tax_total: invoice.tax_total,
      tax_total_formatted: formatCurrency(invoice.tax_total),
      shipping_total: invoice.shipping_total,
      shipping_total_formatted: formatCurrency(invoice.shipping_total),
      discount_total: invoice.discount_total,
      discount_total_formatted: formatCurrency(invoice.discount_total),
      grand_total: invoice.grand_total,
      grand_total_formatted: formatCurrency(invoice.grand_total),
      currency: invoice.currency,
      type: invoice.type,
    };
  }

  /**
   * Validate HTML template
   * Checks for XSS vulnerabilities and validates structure
   */
  validateTemplate(html: string): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Basic HTML structure check
    if (!html || html.trim().length === 0) {
      errors.push('Template HTML content cannot be empty');
    }

    // Check for dangerous scripts (should be sanitized, but check anyway)
    const scriptPattern = /<script[\s\S]*?>[\s\S]*?<\/script>/gi;
    if (scriptPattern.test(html)) {
      errors.push('Template contains <script> tags which are not allowed');
    }

    // Check for inline event handlers
    const eventHandlerPattern = /on\w+\s*=/gi;
    if (eventHandlerPattern.test(html)) {
      errors.push('Template contains inline event handlers which are not allowed');
    }

    // Try to compile as Handlebars template to check syntax
    try {
      Handlebars.compile(html);
    } catch (error: any) {
      errors.push(`Handlebars template syntax error: ${error.message}`);
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Sanitize HTML to prevent XSS
   */
  private sanitizeHtml(html: string): string {
    return sanitizeHtml(html, {
      allowedTags: [
        'html',
        'head',
        'body',
        'title',
        'meta',
        'style',
        'div',
        'span',
        'p',
        'h1',
        'h2',
        'h3',
        'h4',
        'h5',
        'h6',
        'table',
        'thead',
        'tbody',
        'tr',
        'th',
        'td',
        'ul',
        'ol',
        'li',
        'strong',
        'em',
        'b',
        'i',
        'u',
        'br',
        'hr',
        'img',
        'a',
      ],
      allowedAttributes: {
        '*': ['class', 'id', 'style'],
        img: ['src', 'alt', 'width', 'height'],
        a: ['href', 'target'],
        meta: ['name', 'content', 'charset'],
      },
      allowedStyles: {
        '*': {
          color: [/^#[0-9a-fA-F]{3,6}$/, /^rgb/, /^rgba/],
          'text-align': [/^left$/, /^right$/, /^center$/, /^justify$/],
          'font-size': [/^\d+(?:px|em|rem|%)$/],
          'font-weight': [/^\d+$/, /^normal$/, /^bold$/],
          margin: [/^\d+(?:px|em|rem|%)$/],
          padding: [/^\d+(?:px|em|rem|%)$/],
          width: [/^\d+(?:px|em|rem|%)$/],
          height: [/^\d+(?:px|em|rem|%)$/],
        },
      },
      // Allow data attributes for Handlebars placeholders
      allowedSchemes: ['http', 'https', 'data'],
      // Remove script tags and event handlers
      disallowedTagsMode: 'discard',
    });
  }

  /**
   * Create template
   */
  async createTemplate(input: CreateInvoiceTemplateInput): Promise<InvoiceTemplate> {
    // Validate template
    const validation = this.validateTemplate(input.html_content);
    if (!validation.valid) {
      throw new BusinessLogicError(
        ErrorCode.INVOICE_TEMPLATE_VALIDATION_FAILED,
        `Template validation failed: ${validation.errors.join(', ')}`,
        getUserMessage(ErrorCode.INVOICE_TEMPLATE_VALIDATION_FAILED),
        { errors: validation.errors }
      );
    }

    return await invoiceTemplateRepository.create(input);
  }

  /**
   * Update template
   */
  async updateTemplate(id: string, input: UpdateInvoiceTemplateInput): Promise<InvoiceTemplate> {
    // Validate template if HTML content is being updated
    if (input.html_content) {
      const validation = this.validateTemplate(input.html_content);
      if (!validation.valid) {
        throw new BusinessLogicError(
          ErrorCode.INVOICE_TEMPLATE_VALIDATION_FAILED,
          `Template validation failed: ${validation.errors.join(', ')}`,
          getUserMessage(ErrorCode.INVOICE_TEMPLATE_VALIDATION_FAILED),
          { errors: validation.errors, templateId: id }
        );
      }
    }

    const updated = await invoiceTemplateRepository.update(id, input);
    if (!updated) {
      throw new NotFoundError(
        ErrorCode.INVOICE_TEMPLATE_NOT_FOUND,
        `Template ${id} not found`,
        getUserMessage(ErrorCode.INVOICE_TEMPLATE_NOT_FOUND),
        { templateId: id }
      );
    }

    return updated;
  }

  /**
   * Delete template
   */
  async deleteTemplate(id: string): Promise<boolean> {
    return await invoiceTemplateRepository.delete(id);
  }

  /**
   * Get all templates
   */
  async getAllTemplates(type?: InvoiceTemplateType): Promise<InvoiceTemplate[]> {
    return await invoiceTemplateRepository.findAll(type);
  }
}

export const invoiceTemplateService = new InvoiceTemplateService();
