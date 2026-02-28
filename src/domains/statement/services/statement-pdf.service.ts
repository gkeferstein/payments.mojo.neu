/**
 * Statement PDF Service
 * Generates professional monthly statement PDFs for tenants
 * 
 * Features:
 * - Clear fee breakdown (3.9% + 0.50€ min)
 * - Transaction list
 * - GoBD-compliant format
 * - Professional design matching invoice style
 */

import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';
import { MonthlyStatement, StatementLineItem } from '../models';
import { logger } from '../../../infrastructure/logging/logger';

/**
 * Platform branding
 */
const PLATFORM = {
  name: 'MOJO LLC.',
  product: 'payments.mojo',
  website: 'payments.mojo-institut.de',
  feeRate: '3,9% + 0,50€ min',
};

const COLORS = {
  primary: '#1a365d',
  accent: '#66dd99',
  text: '#1a202c',
  muted: '#718096',
  light: '#e2e8f0',
  success: '#48bb78',
  warning: '#ed8936',
};

const MONTH_NAMES = [
  'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
  'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember',
];

export class StatementPdfService {
  private readonly storagePath: string;

  constructor() {
    this.storagePath =
      process.env.STATEMENT_PDF_STORAGE_PATH || path.join(process.cwd(), 'statements', 'pdf');
    if (!fs.existsSync(this.storagePath)) {
      fs.mkdirSync(this.storagePath, { recursive: true });
    }
  }

  /**
   * Generate monthly statement PDF
   */
  async generateStatementPdf(
    statement: MonthlyStatement,
    lineItems: StatementLineItem[]
  ): Promise<string> {
    const periodStr = `${statement.period_year}-${String(statement.period_month).padStart(2, '0')}`;
    const filename = `statement_${statement.tenant_id.substring(0, 8)}_${periodStr}.pdf`;
    const filepath = path.join(this.storagePath, filename);

    return new Promise((resolve, reject) => {
      try {
        const doc = new PDFDocument({
          size: 'A4',
          margins: { top: 50, left: 50, right: 50, bottom: 80 },
        });
        const stream = fs.createWriteStream(filepath);
        doc.pipe(stream);

        const pageWidth = 595.28 - 100; // A4 width minus margins

        // === HEADER ===
        this.renderHeader(doc, statement, pageWidth);

        // === SUMMARY BOX ===
        let y = this.renderSummaryBox(doc, statement, 130, pageWidth);

        // === FEE BREAKDOWN ===
        y = this.renderFeeBreakdown(doc, statement, y + 25, pageWidth);

        // === TRANSACTION TABLE ===
        this.renderTransactionTable(doc, lineItems, y + 25, pageWidth);

        // === FOOTER ===
        this.renderFooter(doc, pageWidth);

        doc.end();

        stream.on('finish', () => {
          logger.info('Statement PDF generated', {
            statementId: statement.id,
            tenantId: statement.tenant_id,
            period: periodStr,
            filepath,
          });
          resolve(filepath);
        });
        stream.on('error', reject);
      } catch (e: any) {
        logger.error('Failed to generate statement PDF', { error: e.message });
        reject(e);
      }
    });
  }

  /**
   * Render header
   */
  private renderHeader(doc: PDFKit.PDFDocument, statement: MonthlyStatement, pageWidth: number): void {
    // Logo/Title
    doc
      .fontSize(22)
      .font('Helvetica-Bold')
      .fillColor(COLORS.primary)
      .text(PLATFORM.product, 50, 45);

    // Statement title
    doc
      .fontSize(18)
      .fillColor(COLORS.accent)
      .text('MONATSABRECHNUNG', 50, 45, { width: pageWidth, align: 'right' });

    // Period
    const periodDisplay = `${MONTH_NAMES[statement.period_month - 1]} ${statement.period_year}`;
    doc
      .fontSize(11)
      .font('Helvetica')
      .fillColor(COLORS.muted)
      .text(periodDisplay, 50, 72, { width: pageWidth, align: 'right' });

    // Tenant info
    doc
      .fontSize(10)
      .fillColor(COLORS.text)
      .text(`Händler: ${statement.tenant_name}`, 50, 75);

    doc
      .fontSize(8)
      .fillColor(COLORS.muted)
      .text(`ID: ${statement.tenant_id.substring(0, 8)}`, 50, 90);

    // Separator
    doc
      .moveTo(50, 110)
      .lineTo(pageWidth + 50, 110)
      .strokeColor(COLORS.accent)
      .lineWidth(2)
      .stroke();
  }

  /**
   * Render summary box
   */
  private renderSummaryBox(
    doc: PDFKit.PDFDocument,
    statement: MonthlyStatement,
    startY: number,
    pageWidth: number
  ): number {
    const boxHeight = 120;

    // Background
    doc.rect(50, startY, pageWidth, boxHeight).fillColor('#f0fdf4').fill();

    // Title
    doc
      .fontSize(12)
      .font('Helvetica-Bold')
      .fillColor(COLORS.primary)
      .text('Übersicht', 65, startY + 15);

    // Left column: Revenue breakdown
    let y = startY + 40;
    const leftCol = 65;
    const midCol = 250;

    // Gross revenue
    doc.fontSize(9).font('Helvetica').fillColor(COLORS.text);
    doc.text('Bruttoumsatz', leftCol, y);
    doc.text(this.fmtCurrency(statement.gross_revenue), leftCol + 120, y, { align: 'right', width: 80 });

    y += 18;

    // Platform fee
    doc.fillColor(COLORS.muted);
    doc.text('./. Zahlungsgebühr', leftCol, y);
    doc.fillColor('#e53e3e');
    doc.text(`-${this.fmtCurrency(statement.platform_fee_total)}`, leftCol + 120, y, { align: 'right', width: 80 });

    y += 18;

    // Separator line
    doc.moveTo(leftCol, y).lineTo(leftCol + 200, y).strokeColor(COLORS.accent).lineWidth(1).stroke();
    y += 8;

    // Net payout
    doc
      .fontSize(11)
      .font('Helvetica-Bold')
      .fillColor(COLORS.success)
      .text('Auszahlung', leftCol, y);
    doc.text(this.fmtCurrency(statement.net_payout), leftCol + 120, y, { align: 'right', width: 80 });

    // Right column: Statistics
    y = startY + 40;
    doc.fontSize(8).font('Helvetica').fillColor(COLORS.muted);

    doc.text('Transaktionen', midCol, y);
    doc.fillColor(COLORS.text).text(statement.transaction_count.toString(), midCol + 80, y, { align: 'right', width: 60 });
    y += 14;

    doc.fillColor(COLORS.muted).text('Erfolgreiche', midCol, y);
    doc.fillColor(COLORS.text).text(statement.successful_transactions.toString(), midCol + 80, y, { align: 'right', width: 60 });
    y += 14;

    if (statement.refund_count > 0) {
      doc.fillColor(COLORS.muted).text('Erstattungen', midCol, y);
      doc.fillColor('#e53e3e').text(`${statement.refund_count} (${this.fmtCurrency(statement.refund_amount)})`, midCol + 80, y, { align: 'right', width: 60 });
    }

    return startY + boxHeight;
  }

  /**
   * Render fee breakdown
   */
  private renderFeeBreakdown(
    doc: PDFKit.PDFDocument,
    statement: MonthlyStatement,
    startY: number,
    pageWidth: number
  ): number {
    doc
      .fontSize(10)
      .font('Helvetica-Bold')
      .fillColor(COLORS.primary)
      .text('Gebührenberechnung', 50, startY);

    let y = startY + 20;

    // Table header
    doc.rect(50, y, pageWidth, 18).fillColor(COLORS.light).fill();
    doc.fontSize(8).font('Helvetica-Bold').fillColor(COLORS.text);
    doc.text('Beschreibung', 55, y + 5);
    doc.text('Berechnungsgrundlage', 200, y + 5);
    doc.text('Betrag', 450, y + 5, { width: 90, align: 'right' });

    y += 18;

    // Fee row
    doc.fontSize(8).font('Helvetica').fillColor(COLORS.text);
    doc.text('Zahlungsgebühr', 55, y + 5);
    doc.text(`${PLATFORM.feeRate} von ${this.fmtCurrency(statement.gross_revenue)}`, 200, y + 5);
    doc.font('Helvetica-Bold').text(this.fmtCurrency(statement.platform_fee_total), 450, y + 5, { width: 90, align: 'right' });

    y += 20;

    // Info text
    doc
      .fontSize(7)
      .font('Helvetica')
      .fillColor(COLORS.muted)
      .text('Die Zahlungsgebühr deckt alle Kosten der Zahlungsabwicklung (Kreditkarten, SEPA, etc.) ab. Es fallen keine weiteren Gebühren an.', 55, y);

    return y + 20;
  }

  /**
   * Render transaction table
   */
  private renderTransactionTable(
    doc: PDFKit.PDFDocument,
    lineItems: StatementLineItem[],
    startY: number,
    pageWidth: number
  ): number {
    doc
      .fontSize(10)
      .font('Helvetica-Bold')
      .fillColor(COLORS.primary)
      .text('Transaktionen', 50, startY);

    let y = startY + 20;

    // Table header
    doc.rect(50, y, pageWidth, 20).fillColor(COLORS.accent).fill();
    doc.fontSize(7).font('Helvetica-Bold').fillColor('white');
    doc.text('Datum', 55, y + 6);
    doc.text('Bestellung', 110, y + 6);
    doc.text('Kunde', 200, y + 6);
    doc.text('Brutto', 300, y + 6, { width: 60, align: 'right' });
    doc.text('Gebühr', 370, y + 6, { width: 60, align: 'right' });
    doc.text('Netto', 440, y + 6, { width: 60, align: 'right' });

    y += 20;

    // Limit to first 25 items for space
    const displayItems = lineItems.slice(0, 25);
    const hasMore = lineItems.length > 25;

    displayItems.forEach((item, i) => {
      const rowH = 16;
      if (i % 2 === 0) {
        doc.rect(50, y, pageWidth, rowH).fillColor('#f7fafc').fill();
      }

      doc.fontSize(7).font('Helvetica').fillColor(COLORS.text);

      // Date
      doc.text(this.fmtDate(item.transaction_date), 55, y + 4);

      // Order reference
      const orderRef = item.order_number || item.order_id.substring(0, 8);
      doc.text(orderRef, 110, y + 4);

      // Customer (anonymized)
      doc.text(item.customer_reference || '-', 200, y + 4);

      // Amounts
      const isRefund = item.type === 'refund';
      if (isRefund) {
        doc.fillColor('#e53e3e');
      }

      doc.text(this.fmtCurrency(item.gross_amount), 300, y + 4, { width: 60, align: 'right' });
      doc.text(this.fmtCurrency(item.platform_fee), 370, y + 4, { width: 60, align: 'right' });
      doc.font('Helvetica-Bold').text(this.fmtCurrency(item.net_amount), 440, y + 4, { width: 60, align: 'right' });

      y += rowH;
    });

    // Show "more items" note if truncated
    if (hasMore) {
      y += 5;
      doc
        .fontSize(7)
        .font('Helvetica')
        .fillColor(COLORS.muted)
        .text(`... und ${lineItems.length - 25} weitere Transaktionen. Vollständige Liste im Dashboard verfügbar.`, 55, y);
      y += 15;
    }

    return y;
  }

  /**
   * Render footer
   */
  private renderFooter(doc: PDFKit.PDFDocument, pageWidth: number): void {
    const footerY = 841.89 - 60; // A4 height minus margin

    doc
      .fontSize(7)
      .font('Helvetica')
      .fillColor(COLORS.muted)
      .text(
        `Generiert am ${this.fmtDate(new Date())} · ${PLATFORM.product} by ${PLATFORM.name}`,
        50,
        footerY,
        { width: pageWidth, align: 'center' }
      );

    doc
      .fontSize(6)
      .fillColor(COLORS.light)
      .text(PLATFORM.website, 50, footerY + 12, { width: pageWidth, align: 'center' });
  }

  /**
   * Format currency
   */
  private fmtCurrency(amount: number, currency = 'EUR'): string {
    return new Intl.NumberFormat('de-DE', { style: 'currency', currency }).format(amount);
  }

  /**
   * Format date
   */
  private fmtDate(date: Date | string): string {
    return new Date(date).toLocaleDateString('de-DE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  }
}

export const statementPdfService = new StatementPdfService();

