/**
 * PDF Service - Professional invoice PDF generation
 *
 * Generates invoices on behalf of tenants (German merchants).
 * Uses tenant company information for proper GOBD-compliant invoices.
 * Falls back to placeholder if tenant hasn't configured company data.
 *
 * Note: The platform (MOJO LLC. Texas) is NOT the invoice issuer.
 * Tenants issue invoices to their customers using their own company details.
 */

import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';
import { Invoice, InvoiceItem } from '../models';
import { logger } from '../../../infrastructure/logging/logger';
import { auditLogService } from '../../../infrastructure/audit';
import { tenantService } from '../../tenant/services/tenant.service';

/**
 * Platform information (shown in footer as "powered by")
 */
const PLATFORM = {
  name: 'MOJO LLC.',
  product: 'payments.mojo',
  website: 'payments.mojo-institut.de',
};

/**
 * Fallback company data when tenant hasn't configured their info
 */
const UNCONFIGURED_COMPANY = {
  name: '[Firmenname nicht konfiguriert]',
  address: '[Bitte konfigurieren Sie Ihre Firmendaten]',
};

const COLORS = {
  primary: '#1a365d',
  accent: '#66dd99',
  text: '#1a202c',
  muted: '#718096',
  light: '#e2e8f0',
  warning: '#ed8936',
};

/**
 * Company data interface for PDF generation
 */
interface CompanyData {
  name: string;
  legalForm?: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  postalCode?: string;
  country?: string;
  vatNumber?: string;
  taxId?: string;
  email?: string;
  phone?: string;
  website?: string;
  bankName?: string;
  iban?: string;
  bic?: string;
  registerCourt?: string;
  registerNumber?: string;
  managingDirector?: string;
  isConfigured: boolean;
}

export class PdfService {
  private readonly storagePath: string;

  constructor() {
    this.storagePath =
      process.env.INVOICE_PDF_STORAGE_PATH || path.join(process.cwd(), 'invoices', 'pdf');
    if (!fs.existsSync(this.storagePath)) {
      fs.mkdirSync(this.storagePath, { recursive: true });
    }
  }

  /**
   * Get company data from tenant
   */
  private async getCompanyData(tenantId?: string): Promise<CompanyData> {
    if (!tenantId) {
      return {
        name: UNCONFIGURED_COMPANY.name,
        addressLine1: UNCONFIGURED_COMPANY.address,
        isConfigured: false,
      };
    }

    try {
      const tenant = await tenantService.getTenantById(tenantId);
      if (!tenant) {
        logger.warn('Tenant not found for invoice PDF', { tenantId });
        return {
          name: UNCONFIGURED_COMPANY.name,
          addressLine1: UNCONFIGURED_COMPANY.address,
          isConfigured: false,
        };
      }

      // Check if tenant has configured company data
      const isConfigured = !!(tenant.company_name && tenant.company_address_line1);

      return {
        name: tenant.company_name || tenant.name || UNCONFIGURED_COMPANY.name,
        legalForm: tenant.company_legal_form,
        addressLine1: tenant.company_address_line1 || UNCONFIGURED_COMPANY.address,
        addressLine2: tenant.company_address_line2,
        city: tenant.company_city,
        postalCode: tenant.company_postal_code,
        country: tenant.company_country || 'DE',
        vatNumber: tenant.company_vat_number,
        taxId: tenant.company_tax_id,
        email: tenant.company_email,
        phone: tenant.company_phone,
        website: tenant.company_website,
        bankName: tenant.company_bank_name,
        iban: tenant.company_iban,
        bic: tenant.company_bic,
        registerCourt: tenant.company_register_court,
        registerNumber: tenant.company_register_number,
        managingDirector: tenant.company_managing_director,
        isConfigured,
      };
    } catch (error: any) {
      logger.error('Error loading tenant for invoice PDF', { tenantId, error: error.message });
      return {
        name: UNCONFIGURED_COMPANY.name,
        addressLine1: UNCONFIGURED_COMPANY.address,
        isConfigured: false,
      };
    }
  }

  /**
   * Format company name with legal form
   */
  private formatCompanyName(company: CompanyData): string {
    if (company.legalForm) {
      return `${company.name} ${company.legalForm}`;
    }
    return company.name;
  }

  /**
   * Build sender line for envelope window
   */
  private buildSenderLine(company: CompanyData): string {
    const parts = [this.formatCompanyName(company)];
    if (company.addressLine1 && company.isConfigured) {
      parts.push(company.addressLine1);
    }
    if (company.postalCode && company.city) {
      parts.push(`${company.postalCode} ${company.city}`);
    }
    return parts.join(' · ');
  }

  async generateInvoicePdfFromHtml(invoice: Invoice, _t?: any): Promise<string> {
    return this.generateInvoicePdf(invoice);
  }

  async generateInvoicePdf(invoice: Invoice): Promise<string> {
    const invoiceNumber =
      invoice.invoice_number || `INV-${invoice.id.substring(0, 8).toUpperCase()}`;
    const filename = `${invoiceNumber}.pdf`;
    const filepath = path.join(this.storagePath, filename);

    // Load tenant company data
    const company = await this.getCompanyData(invoice.tenant_id);

    return new Promise((resolve, reject) => {
      try {
        const doc = new PDFDocument({
          size: 'A4',
          margins: { top: 50, left: 50, right: 50, bottom: 0 },
        });
        const stream = fs.createWriteStream(filepath);
        doc.pipe(stream);

        const pageWidth = 595.28 - 100;
        const footerY = 841.89 - 60; // More space for footer

        // === WARNING if company not configured ===
        if (!company.isConfigured) {
          doc
            .rect(50, 10, pageWidth, 25)
            .fillColor(COLORS.warning)
            .fill();
          doc
            .fontSize(8)
            .font('Helvetica-Bold')
            .fillColor('white')
            .text('⚠ Firmendaten nicht konfiguriert - Bitte in den Einstellungen vervollständigen', 55, 18);
        }

        const headerOffset = company.isConfigured ? 0 : 30;

        // === HEADER ===
        doc
          .fontSize(22)
          .font('Helvetica-Bold')
          .fillColor(COLORS.primary)
          .text(this.formatCompanyName(company), 50, 45 + headerOffset);

        const title = invoice.type === 'credit_note' ? 'STORNORECHNUNG' : 'RECHNUNG';
        doc
          .fontSize(24)
          .fillColor(COLORS.accent)
          .text(title, 50, 45 + headerOffset, { width: pageWidth, align: 'right' });

        doc
          .fontSize(11)
          .font('Helvetica')
          .fillColor(COLORS.muted)
          .text(invoiceNumber, 50, 75 + headerOffset, { width: pageWidth, align: 'right' });

        doc
          .moveTo(50, 100 + headerOffset)
          .lineTo(pageWidth + 50, 100 + headerOffset)
          .strokeColor(COLORS.accent)
          .lineWidth(2)
          .stroke();

        // === SENDER (envelope window line) ===
        doc
          .fontSize(7)
          .fillColor(COLORS.muted)
          .text(this.buildSenderLine(company), 50, 115 + headerOffset);

        // === RECIPIENT ===
        const customer = invoice.customer_snapshot || {};
        let y = 135 + headerOffset;

        doc
          .fontSize(9)
          .font('Helvetica-Bold')
          .fillColor(COLORS.accent)
          .text('Rechnungsempfänger', 50, y);
        y += 14;

        doc.font('Helvetica').fillColor(COLORS.text).fontSize(9);
        if (customer.company) {
          doc.text(customer.company, 50, y);
          y += 11;
        }
        const name = [customer.first_name, customer.last_name].filter(Boolean).join(' ');
        if (name) {
          doc.text(name, 50, y);
          y += 11;
        }
        if (customer.address_line1) {
          doc.text(customer.address_line1, 50, y);
          y += 11;
        }
        const cityLine = [customer.postal_code, customer.city].filter(Boolean).join(' ');
        if (cityLine) {
          doc.text(cityLine, 50, y);
          y += 11;
        }
        if (customer.country) {
          doc.text(customer.country, 50, y);
          y += 11;
        }

        // === COMPANY INFO BOX (right side) ===
        if (company.isConfigured) {
          const infoX = 350;
          let infoY = 135 + headerOffset;
          doc.fontSize(7).fillColor(COLORS.muted);

          if (company.email) {
            doc.text(`E-Mail: ${company.email}`, infoX, infoY);
            infoY += 9;
          }
          if (company.phone) {
            doc.text(`Tel.: ${company.phone}`, infoX, infoY);
            infoY += 9;
          }
          if (company.website) {
            doc.text(`Web: ${company.website}`, infoX, infoY);
            infoY += 9;
          }
          if (company.vatNumber) {
            doc.text(`USt-IdNr.: ${company.vatNumber}`, infoX, infoY);
            infoY += 9;
          }
          if (company.taxId) {
            doc.text(`Steuernr.: ${company.taxId}`, infoX, infoY);
            infoY += 9;
          }
        }

        // === METADATA BOX ===
        const metaY = Math.max(y + 15, 210 + headerOffset);
        doc.rect(50, metaY, pageWidth, 45).fillColor('#f0fdf4').fill();

        doc.fontSize(7).fillColor(COLORS.muted);
        doc.text('Rechnungsnummer', 65, metaY + 10);
        doc.text('Rechnungsdatum', 200, metaY + 10);
        doc.text('Bestellreferenz', 340, metaY + 10);

        doc.fontSize(10).font('Helvetica-Bold').fillColor(COLORS.text);
        doc.text(invoiceNumber, 65, metaY + 23);
        doc.text(invoice.issued_at ? this.fmtDate(invoice.issued_at) : '-', 200, metaY + 23);
        doc.text(
          invoice.metadata?.source_order_id || invoice.order_id.substring(0, 8),
          340,
          metaY + 23
        );
        doc.font('Helvetica');

        // === ITEMS TABLE ===
        let tableY = metaY + 60;

        doc.rect(50, tableY, pageWidth, 20).fillColor(COLORS.accent).fill();
        doc.fontSize(8).font('Helvetica-Bold').fillColor('white');
        doc.text('Pos', 55, tableY + 6);
        doc.text('Beschreibung', 80, tableY + 6);
        doc.text('Menge', 330, tableY + 6, { width: 40, align: 'right' });
        doc.text('Preis', 380, tableY + 6, { width: 70, align: 'right' });
        doc.text('Gesamt', 460, tableY + 6, { width: 80, align: 'right' });

        tableY += 20;
        doc.font('Helvetica').fillColor(COLORS.text).fontSize(8);

        invoice.invoice_items.forEach((item: InvoiceItem, i: number) => {
          const rowH = 20;
          if (i % 2 === 0) {
            doc.rect(50, tableY, pageWidth, rowH).fillColor('#f7fafc').fill();
          }
          doc.fillColor(COLORS.text);
          doc.text((i + 1).toString(), 55, tableY + 6);
          doc.text(item.name, 80, tableY + 6, { width: 240 });
          doc.text(item.quantity.toString(), 330, tableY + 6, { width: 40, align: 'right' });
          doc.text(this.fmtCurrency(item.unit_price, invoice.currency), 380, tableY + 6, {
            width: 70,
            align: 'right',
          });
          doc
            .font('Helvetica-Bold')
            .text(this.fmtCurrency(item.total_price, invoice.currency), 460, tableY + 6, {
              width: 80,
              align: 'right',
            })
            .font('Helvetica');
          tableY += rowH;
        });

        doc
          .moveTo(50, tableY)
          .lineTo(pageWidth + 50, tableY)
          .strokeColor(COLORS.light)
          .lineWidth(1)
          .stroke();

        // === TOTALS ===
        let totY = tableY + 15;
        const labelX = 365;
        const valueX = 460;
        const valueW = 80;

        doc
          .fontSize(9)
          .fillColor(COLORS.muted)
          .text('Zwischensumme:', labelX, totY, { width: 90, align: 'right' });
        doc
          .fillColor(COLORS.text)
          .text(this.fmtCurrency(invoice.subtotal, invoice.currency), valueX, totY, {
            width: valueW,
            align: 'right',
            lineBreak: false,
          });
        totY += 14;

        if (invoice.tax_total > 0) {
          doc
            .fillColor(COLORS.muted)
            .text(`MwSt. (${(invoice as any).tax_percentage || 19}%):`, labelX, totY, { width: 90, align: 'right' });
          doc
            .fillColor(COLORS.text)
            .text(this.fmtCurrency(invoice.tax_total, invoice.currency), valueX, totY, {
              width: valueW,
              align: 'right',
              lineBreak: false,
            });
          totY += 14;
        }

        if (invoice.shipping_total > 0) {
          doc.fillColor(COLORS.muted).text('Versand:', labelX, totY, { width: 90, align: 'right' });
          doc
            .fillColor(COLORS.text)
            .text(this.fmtCurrency(invoice.shipping_total, invoice.currency), valueX, totY, {
              width: valueW,
              align: 'right',
              lineBreak: false,
            });
          totY += 14;
        }

        if (invoice.discount_total > 0) {
          doc.fillColor(COLORS.accent).text('Rabatt:', labelX, totY, { width: 90, align: 'right' });
          doc.text('-' + this.fmtCurrency(invoice.discount_total, invoice.currency), valueX, totY, {
            width: valueW,
            align: 'right',
            lineBreak: false,
          });
          totY += 14;
        }

        totY += 2;
        doc
          .moveTo(labelX, totY)
          .lineTo(pageWidth + 50, totY)
          .strokeColor(COLORS.accent)
          .lineWidth(2)
          .stroke();
        totY += 8;

        doc
          .fontSize(11)
          .font('Helvetica-Bold')
          .fillColor(COLORS.primary)
          .text('Gesamtbetrag:', labelX, totY, { width: 90, align: 'right' });
        const totalColor = invoice.type === 'credit_note' ? '#e53e3e' : COLORS.primary;
        doc
          .fillColor(totalColor)
          .text(this.fmtCurrency(invoice.grand_total, invoice.currency), valueX, totY, {
            width: valueW,
            align: 'right',
            lineBreak: false,
          });

        // === THANK YOU ===
        totY += 30;
        if (invoice.type === 'credit_note') {
          doc
            .fontSize(9)
            .font('Helvetica')
            .fillColor(COLORS.text)
            .text('Der Betrag wird Ihnen gutgeschrieben.', 50, totY);
        } else {
          doc
            .fontSize(10)
            .font('Helvetica-Bold')
            .fillColor(COLORS.accent)
            .text('Vielen Dank für Ihr Vertrauen!', 50, totY);
        }

        // === BANK DETAILS (if configured) ===
        if (company.isConfigured && (company.iban || company.bankName)) {
          totY += 25;
          doc.fontSize(8).font('Helvetica-Bold').fillColor(COLORS.primary).text('Bankverbindung:', 50, totY);
          totY += 12;
          doc.font('Helvetica').fillColor(COLORS.text).fontSize(8);
          if (company.bankName) {
            doc.text(`Bank: ${company.bankName}`, 50, totY);
            totY += 10;
          }
          if (company.iban) {
            doc.text(`IBAN: ${company.iban}`, 50, totY);
            totY += 10;
          }
          if (company.bic) {
            doc.text(`BIC: ${company.bic}`, 50, totY);
          }
        }

        // === FOOTER ===
        // Line 1: Company info
        let footerLine1 = this.formatCompanyName(company);
        if (company.addressLine1 && company.isConfigured) {
          footerLine1 += ` · ${company.addressLine1}`;
        }
        if (company.postalCode && company.city) {
          footerLine1 += ` · ${company.postalCode} ${company.city}`;
        }

        // Line 2: Registration info (if configured)
        let footerLine2 = '';
        if (company.isConfigured) {
          const regParts: string[] = [];
          if (company.registerCourt && company.registerNumber) {
            regParts.push(`${company.registerCourt} ${company.registerNumber}`);
          }
          if (company.managingDirector) {
            regParts.push(`Geschäftsführer: ${company.managingDirector}`);
          }
          if (company.vatNumber) {
            regParts.push(`USt-IdNr.: ${company.vatNumber}`);
          }
          footerLine2 = regParts.join(' · ');
        }

        // Line 3: Platform reference
        const footerLine3 = `Erstellt über ${PLATFORM.product} · ${PLATFORM.website}`;

        doc.fontSize(7).fillColor(COLORS.muted);
        doc.text(footerLine1, 50, footerY, { width: pageWidth, align: 'center', lineBreak: false });
        if (footerLine2) {
          doc.text(footerLine2, 50, footerY + 10, { width: pageWidth, align: 'center', lineBreak: false });
        }
        doc.fontSize(6).fillColor(COLORS.light);
        doc.text(footerLine3, 50, footerY + (footerLine2 ? 22 : 12), { width: pageWidth, align: 'center', lineBreak: false });

        doc.end();

        stream.on('finish', () => {
          logger.info('Invoice PDF generated', {
            invoiceId: invoice.id,
            invoiceNumber,
            filepath,
            tenantId: invoice.tenant_id,
            companyConfigured: company.isConfigured,
          });
          // Audit log - fire and forget but with internal queue fallback
          // The auditLogService.log() method never throws - it queues failures internally
          auditLogService.log({
            entity_type: 'invoice',
            entity_id: invoice.id,
            action: 'update',
            field_name: 'pdf_path',
            changed_by: 'system',
            change_reason: 'PDF generated',
            metadata: { invoice_number: invoiceNumber, pdf_path: filepath },
          });
          resolve(filepath);
        });
        stream.on('error', reject);
      } catch (e: any) {
        reject(e);
      }
    });
  }

  getPdfPath(invoice: Invoice): string | null {
    return invoice.pdf_path || null;
  }

  async readPdfBuffer(pdfPath: string | null): Promise<Buffer> {
    if (!pdfPath) {
      throw new Error('PDF path is not set');
    }
    if (!fs.existsSync(pdfPath)) {
      throw new Error(`PDF file not found: ${pdfPath}`);
    }
    return fs.readFileSync(pdfPath);
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  // @ts-expect-error - Method is intentionally unused but kept for future use
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  private validatePdfPath(_fp: string): void {
    if (!path.resolve(_fp).startsWith(path.resolve(this.storagePath)))
      throw new Error('Invalid path');
  }

  private fmtCurrency(amt: number, cur = 'EUR'): string {
    return new Intl.NumberFormat('de-DE', { style: 'currency', currency: cur }).format(amt);
  }

  private fmtDate(d: string | Date): string {
    return new Date(d).toLocaleDateString('de-DE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  }
}

export const pdfService = new PdfService();
