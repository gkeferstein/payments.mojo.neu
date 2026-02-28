/**
 * DATEV Export Service
 * Generates DATEV XML format exports for invoices
 */

import { create } from 'xmlbuilder2';
import iconv from 'iconv-lite';
import { invoiceRepository } from '../repositories/invoice.repository';
import { datevConfigRepository } from '../repositories/datev-config.repository';
import { tenantRepository } from '../../tenant/repositories/tenant.repository';
import {
  Invoice,
  InvoiceItem,
  DatevConfig,
  mapTaxRateToDatevTaxKey,
  InvoiceType,
  InvoiceStatus,
} from '../models';
import { logger } from '../../../infrastructure/logging/logger';
import { NotFoundError, ErrorCode, getUserMessage } from '../../../infrastructure/errors';

/**
 * DATEV Buchung (Booking Entry) Interface
 */
interface DatevBuchung {
  Umsatz: string; // Betrag (netto für Erlös, brutto für Gesamt)
  SollHaben: 'S' | 'H'; // S = Soll, H = Haben
  WKZ: string; // Währungscode (EUR)
  Kurs?: string;
  BasisUmrechnungsFaktor?: string;
  Konto: string; // Kontonummer (Erlöskonto oder Steuerkonto)
  GegenKonto?: string; // Gegenkonto (Bankkonto)
  Buchungstext: string; // Beschreibung
  Belegnummer?: string; // Rechnungsnummer
  Belegdatum: string; // TTMMJJJJ Format
  Belegfeld1?: string; // Zusätzliches Feld (z.B. "Gutschrift" für Credit Notes)
  Belegfeld2?: string;
  Skonto?: string;
  Buchungstyp?: string;
  Umsatzsteuer?: string; // Steuerschlüssel (1, 2, 0)
}

export class DatevExportService {
  /**
   * Export invoices to DATEV XML format
   */
  async exportToDatevXml(tenantId: string, fromDate: Date, toDate: Date): Promise<Buffer> {
    // Get DATEV configuration
    const config = await datevConfigRepository.findByTenantId(tenantId);
    if (!config) {
      throw new NotFoundError(
        ErrorCode.CONFIGURATION_ERROR,
        'DATEV configuration not found for tenant',
        'DATEV-Konfiguration für diesen Mandanten nicht gefunden. Bitte konfigurieren Sie DATEV-Einstellungen.',
        { tenantId }
      );
    }

    if (!config.enabled) {
      throw new Error('DATEV export is disabled for this tenant');
    }

    // Get tenant information
    const tenant = await tenantRepository.findById(tenantId);
    if (!tenant) {
      throw new NotFoundError(
        ErrorCode.TENANT_NOT_FOUND,
        `Tenant ${tenantId} not found`,
        getUserMessage(ErrorCode.TENANT_NOT_FOUND),
        { tenantId }
      );
    }

    // Get invoices for date range — push ALL filters to DB to avoid memory issues
    // Previously loaded ALL invoices and filtered in-memory (dangerous for large datasets)
    const tenantInvoices = await invoiceRepository.findAll({
      tenant_id: tenantId,
      status: InvoiceStatus.ISSUED,
      from_date: fromDate,
      to_date: toDate,
    });

    if (tenantInvoices.length === 0) {
      logger.warn('No invoices found for DATEV export', { tenantId, fromDate, toDate });
    }

    // Generate XML
    const xmlString = this.generateDatevXml(tenantInvoices, config);

    // Convert to ISO-8859-1 encoding
    const iso88591Buffer = iconv.encode(xmlString, 'ISO-8859-1');

    return iso88591Buffer;
  }

  /**
   * Generate DATEV XML from invoices
   */
  private generateDatevXml(invoices: Invoice[], config: DatevConfig): string {
    const now = new Date();
    const erzeugtAm = this.formatDateForDatev(now);
    const erzeugtUm = this.formatTimeForDatev(now);

    // Create XML root
    const root = create({ version: '1.0', encoding: 'ISO-8859-1' })
      .ele('DATEV')
      .ele('Export')
      .ele('Kategorie')
      .txt('EXTF')
      .up()
      .ele('Version')
      .txt('6.1')
      .up()
      .ele('Datenlieferant')
      .txt('payments.mojo')
      .up()
      .ele('ErzeugtAm')
      .txt(erzeugtAm)
      .up()
      .ele('ErzeugtUm')
      .txt(erzeugtUm)
      .up()
      .ele('Buchungen');

    // Generate bookings for each invoice
    for (const invoice of invoices) {
      const buchungen = this.mapInvoiceToDatevEntries(invoice, config);
      for (const buchung of buchungen) {
        const buchungEle = root.ele('Buchung');
        if (buchung.Umsatz) buchungEle.ele('Umsatz').txt(buchung.Umsatz);
        if (buchung.SollHaben) buchungEle.ele('SollHaben').txt(buchung.SollHaben);
        if (buchung.WKZ) buchungEle.ele('WKZ').txt(buchung.WKZ);
        if (buchung.Kurs) buchungEle.ele('Kurs').txt(buchung.Kurs);
        if (buchung.BasisUmrechnungsFaktor)
          buchungEle.ele('BasisUmrechnungsFaktor').txt(buchung.BasisUmrechnungsFaktor);
        if (buchung.Konto) buchungEle.ele('Konto').txt(buchung.Konto);
        if (buchung.GegenKonto) buchungEle.ele('GegenKonto').txt(buchung.GegenKonto);
        if (buchung.Buchungstext) buchungEle.ele('Buchungstext').txt(buchung.Buchungstext);
        if (buchung.Belegnummer) buchungEle.ele('Belegnummer').txt(buchung.Belegnummer);
        if (buchung.Belegdatum) buchungEle.ele('Belegdatum').txt(buchung.Belegdatum);
        if (buchung.Belegfeld1) buchungEle.ele('Belegfeld1').txt(buchung.Belegfeld1);
        if (buchung.Belegfeld2) buchungEle.ele('Belegfeld2').txt(buchung.Belegfeld2);
        if (buchung.Skonto) buchungEle.ele('Skonto').txt(buchung.Skonto);
        if (buchung.Buchungstyp) buchungEle.ele('Buchungstyp').txt(buchung.Buchungstyp);
        if (buchung.Umsatzsteuer) buchungEle.ele('Umsatzsteuer').txt(buchung.Umsatzsteuer);
        // No need for root.up() - xmlbuilder2 handles closing automatically
      }
    }

    root.up(); // Close Buchungen
    root.up(); // Close Export
    root.up(); // Close DATEV

    return root.end({ prettyPrint: false });
  }

  /**
   * Map invoice to DATEV booking entries
   * Creates multiple booking entries: one for revenue per item, one for tax per tax rate
   */
  private mapInvoiceToDatevEntries(invoice: Invoice, config: DatevConfig): DatevBuchung[] {
    const entries: DatevBuchung[] = [];
    const isCreditNote = invoice.type === InvoiceType.CREDIT_NOTE;
    const multiplier = isCreditNote ? -1 : 1;

    // Format invoice date
    const belegdatum = invoice.issued_at
      ? this.formatDateForDatev(invoice.issued_at)
      : this.formatDateForDatev(invoice.created_at);

    // Group items by tax rate to aggregate tax
    const taxGroups = new Map<number, { items: InvoiceItem[]; totalTax: number }>();

    for (const item of invoice.invoice_items) {
      const taxRate = Math.round((item.tax_rate > 1 ? item.tax_rate : item.tax_rate * 100) || 0);
      if (!taxGroups.has(taxRate)) {
        taxGroups.set(taxRate, { items: [], totalTax: 0 });
      }
      const group = taxGroups.get(taxRate)!;
      group.items.push(item);
      group.totalTax += item.tax_amount * multiplier;
    }

    // Create revenue bookings (one per tax group)
    for (const [taxRate, group] of taxGroups.entries()) {
      const netAmount = group.items.reduce((sum, item) => sum + item.total_price * multiplier, 0);
      const revenueAccount = this.getRevenueAccount(taxRate, config);

      // Revenue booking (Haben = Credit)
      entries.push({
        Umsatz: this.formatAmount(Math.abs(netAmount)),
        SollHaben: 'H', // Haben (Credit) für Erlös
        WKZ: invoice.currency || 'EUR',
        Konto: revenueAccount,
        GegenKonto: config.bank_account || undefined,
        Buchungstext: this.buildBookingText(invoice, group.items),
        Belegnummer: invoice.invoice_number || undefined,
        Belegdatum: belegdatum,
        Belegfeld1: isCreditNote ? 'Gutschrift' : undefined,
        Umsatzsteuer: mapTaxRateToDatevTaxKey(taxRate),
      });

      // Tax booking (only if tax > 0)
      if (taxRate > 0 && Math.abs(group.totalTax) > 0.01) {
        const taxAccount = taxRate === 19 ? config.tax_account_19 : config.tax_account_7;
        entries.push({
          Umsatz: this.formatAmount(Math.abs(group.totalTax)),
          SollHaben: 'H', // Haben (Credit) für Steuer
          WKZ: invoice.currency || 'EUR',
          Konto: taxAccount,
          GegenKonto: config.bank_account || undefined,
          Buchungstext: `Umsatzsteuer ${taxRate}%${isCreditNote ? ' (Gutschrift)' : ''}`,
          Belegnummer: invoice.invoice_number || undefined,
          Belegdatum: belegdatum,
          Belegfeld1: isCreditNote ? 'Gutschrift' : undefined,
        });
      }
    }

    return entries;
  }

  /**
   * Get revenue account based on tax rate
   */
  private getRevenueAccount(taxRate: number, config: DatevConfig): string {
    if (taxRate === 19) {
      return config.revenue_account_19;
    } else if (taxRate === 7) {
      return config.revenue_account_7;
    } else {
      return config.revenue_account_0;
    }
  }

  /**
   * Build booking text from invoice and items
   */
  private buildBookingText(invoice: Invoice, items: InvoiceItem[]): string {
    const itemNames = items.map((item) => item.name).join(', ');
    const prefix = invoice.type === InvoiceType.CREDIT_NOTE ? 'Gutschrift: ' : '';
    const customerName =
      invoice.customer_snapshot?.company ||
      `${invoice.customer_snapshot?.first_name || ''} ${invoice.customer_snapshot?.last_name || ''}`.trim() ||
      invoice.customer_snapshot?.email ||
      'Kunde';

    // Limit text length (DATEV typically allows 60-200 chars, we use 200)
    const text = `${prefix}${itemNames} - ${customerName}`.substring(0, 200);
    return text;
  }

  /**
   * Format date for DATEV (TTMMJJJJ format)
   */
  private formatDateForDatev(date: Date | string): string {
    const d = typeof date === 'string' ? new Date(date) : date;
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = String(d.getFullYear());
    return `${day}${month}${year}`;
  }

  /**
   * Format time for DATEV (HHMMSS format)
   */
  private formatTimeForDatev(date: Date): string {
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');
    return `${hours}${minutes}${seconds}`;
  }

  /**
   * Format amount for DATEV (decimal with comma, no thousand separator)
   */
  private formatAmount(amount: number): string {
    return amount.toFixed(2).replace('.', ',');
  }
}

export const datevExportService = new DatevExportService();

