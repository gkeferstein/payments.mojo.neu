/**
 * GDPR Service
 * Handles DSGVO compliance: data export, anonymization, data portability
 */

import { db } from '../../../infrastructure/database';
import { customerRepository, Customer } from '../repositories/customer.repository';
import { customerClerkMappingRepository } from '../repositories/customer-clerk-mapping.repository';
// import { orderRepository } from '../../order/repositories'; // TODO: Use when needed
// import { paymentRepository } from '../../payment/repositories'; // TODO: Implement payment repository
// import { invoiceRepository } from '../../invoice/repositories'; // TODO: Use when needed
import { logger } from '../../../infrastructure/logging/logger';
import { auditLogService } from '../../../infrastructure/audit';
import crypto from 'crypto';

export interface GdprExportData {
  customer: Customer;
  orders: any[];
  payments: any[];
  invoices: any[];
  exported_at: string;
}

export interface AnonymizationResult {
  success: boolean;
  customer_id: string;
  anonymized_at: string;
  anonymized_fields: string[];
  preserved_data: {
    orders_count: number;
    payments_count: number;
    invoices_count: number;
    reason: string;
  };
}

export class GdprService {
  /**
   * Export all customer data for DSGVO "Right to Access" (Art. 15)
   */
  async exportCustomerData(customerId: string): Promise<GdprExportData> {
    // Get customer
    const customer = await customerRepository.findById(customerId);
    if (!customer) {
      throw new Error(`Customer not found: ${customerId}`);
    }

    // Get all orders
    const orders = await db('orders')
      .where({ customer_id: customerId })
      .orderBy('created_at', 'desc');

    // Get order items for each order
    const ordersWithItems = await Promise.all(
      orders.map(async (order) => {
        const items = await db('order_items').where({ order_id: order.id });
        return {
          ...order,
          items,
        };
      })
    );

    // Get all payments
    const payments = await db('payments')
      .where({ customer_id: customerId })
      .orderBy('created_at', 'desc');

    // Get all invoices
    const invoices = await db('invoices')
      .where({ order_id: db('orders').select('id').where({ customer_id: customerId }) })
      .orderBy('created_at', 'desc');

    // Log export to audit log
    await auditLogService.log({
      entity_type: 'customer',
      entity_id: customerId,
      action: 'create',
      changed_by: 'system:gdpr-export',
      change_reason: 'DSGVO data export request',
      metadata: {
        exported_at: new Date().toISOString(),
      },
    });

    return {
      customer,
      orders: ordersWithItems,
      payments,
      invoices,
      exported_at: new Date().toISOString(),
    };
  }

  /**
   * Export customer data by Clerk user ID
   */
  async exportCustomerDataByClerkUserId(clerkUserId: string): Promise<GdprExportData | null> {
    const customerId =
      await customerClerkMappingRepository.findCustomerIdByClerkUserId(clerkUserId);
    if (!customerId) {
      return null;
    }

    return this.exportCustomerData(customerId);
  }

  /**
   * Anonymize customer data for DSGVO "Right to be Forgotten" (Art. 17)
   * Preserves GoBD-relevant data (orders, payments, invoices)
   */
  async anonymizeCustomer(
    customerId: string,
    reason: string,
    requestId?: string
  ): Promise<AnonymizationResult> {
    const customer = await customerRepository.findById(customerId);
    if (!customer) {
      throw new Error(`Customer not found: ${customerId}`);
    }

    if (customer.anonymized) {
      throw new Error(`Customer already anonymized: ${customerId}`);
    }

    // Generate anonymization hash (first 8 chars of SHA-256)
    const hash = crypto
      .createHash('sha256')
      .update(customerId + customer.email + Date.now().toString())
      .digest('hex')
      .substring(0, 8);

    // Count preserved data
    const ordersCount = await db('orders').where({ customer_id: customerId }).count('*').first();
    const paymentsCount = await db('payments')
      .where({ customer_id: customerId })
      .count('*')
      .first();
    const invoicesCount = await db('invoices')
      .where({ order_id: db('orders').select('id').where({ customer_id: customerId }) })
      .count('*')
      .first();

    // Anonymize personal data
    const anonymizedFields: string[] = [];
    const updateData: any = {
      anonymized: true,
      anonymized_at: new Date(),
      anonymization_reason: reason,
      anonymization_request_id: requestId || null,
      updated_at: new Date(),
    };

    // Anonymize email
    if (customer.email) {
      updateData.email = `anonymized-${hash}@deleted.local`;
      anonymizedFields.push('email');
    }

    // Anonymize name
    if (customer.name) {
      updateData.name = '[Anonymisiert]';
      anonymizedFields.push('name');
    }

    // Anonymize first_name
    if (customer.first_name) {
      updateData.first_name = '[Anonymisiert]';
      anonymizedFields.push('first_name');
    }

    // Anonymize last_name
    if (customer.last_name) {
      updateData.last_name = '[Anonymisiert]';
      anonymizedFields.push('last_name');
    }

    // Anonymize phone
    if (customer.phone) {
      updateData.phone = null;
      anonymizedFields.push('phone');
    }

    // Anonymize address fields
    if (customer.address_line1) {
      updateData.address_line1 = '[Anonymisiert]';
      anonymizedFields.push('address_line1');
    }
    if (customer.address_line2) {
      updateData.address_line2 = null;
      anonymizedFields.push('address_line2');
    }
    if (customer.city) {
      updateData.city = '[Anonymisiert]';
      anonymizedFields.push('city');
    }
    if (customer.postal_code) {
      updateData.postal_code = '[Anonymisiert]';
      anonymizedFields.push('postal_code');
    }

    // Update customer
    await db('customers').where({ id: customerId }).update(updateData);

    // Log anonymization to audit log
    await auditLogService.log({
      entity_type: 'customer',
      entity_id: customerId,
      action: 'update',
      field_name: 'anonymization',
      old_value: {
        email: customer.email,
        name: customer.name,
        anonymized: false,
      },
      new_value: {
        email: updateData.email,
        name: updateData.name,
        anonymized: true,
      },
      changed_by: 'system:gdpr-anonymization',
      change_reason: reason,
      request_id: requestId,
      metadata: {
        anonymized_fields: anonymizedFields,
        preserved_data: {
          orders_count: parseInt(ordersCount?.count as string) || 0,
          payments_count: parseInt(paymentsCount?.count as string) || 0,
          invoices_count: parseInt(invoicesCount?.count as string) || 0,
        },
      },
    });

    logger.info('Customer anonymized', {
      customer_id: customerId,
      anonymized_fields: anonymizedFields,
      request_id: requestId,
    });

    return {
      success: true,
      customer_id: customerId,
      anonymized_at: updateData.anonymized_at.toISOString(),
      anonymized_fields: anonymizedFields,
      preserved_data: {
        orders_count: parseInt(ordersCount?.count as string) || 0,
        payments_count: parseInt(paymentsCount?.count as string) || 0,
        invoices_count: parseInt(invoicesCount?.count as string) || 0,
        reason: 'GoBD Aufbewahrungspflicht (10 Jahre)',
      },
    };
  }

  /**
   * Anonymize customer by Clerk user ID
   */
  async anonymizeCustomerByClerkUserId(
    clerkUserId: string,
    reason: string,
    requestId?: string
  ): Promise<AnonymizationResult | null> {
    const customerId =
      await customerClerkMappingRepository.findCustomerIdByClerkUserId(clerkUserId);
    if (!customerId) {
      return null;
    }

    return this.anonymizeCustomer(customerId, reason, requestId);
  }

  /**
   * Export data in different formats for data portability (Art. 20 DSGVO)
   */
  async exportDataPortability(
    customerId: string,
    format: 'json' | 'csv' | 'xml' = 'json'
  ): Promise<string> {
    const exportData = await this.exportCustomerData(customerId);

    switch (format) {
      case 'json':
        return JSON.stringify(exportData, null, 2);

      case 'csv':
        return this.convertToCsv(exportData);

      case 'xml':
        return this.convertToXml(exportData);

      default:
        throw new Error(`Unsupported format: ${format}`);
    }
  }

  /**
   * Escape CSV values (handles commas, quotes, newlines)
   */
  private escapeCsv(value: any): string {
    if (value === null || value === undefined) return '';
    const str = String(value);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  /**
   * Convert export data to CSV format
   */
  private convertToCsv(data: GdprExportData): string {
    const lines: string[] = [];

    // Customer data
    lines.push('Type,Field,Value');
    lines.push(`Customer,id,${this.escapeCsv(data.customer.id)}`);
    lines.push(`Customer,email,${this.escapeCsv(data.customer.email)}`);
    if (data.customer.name) lines.push(`Customer,name,${this.escapeCsv(data.customer.name)}`);
    if (data.customer.phone) lines.push(`Customer,phone,${this.escapeCsv(data.customer.phone)}`);

    // Orders
    lines.push('');
    lines.push('Orders');
    lines.push('Order ID,Order Number,Status,Total,Currency,Created At');
    for (const order of data.orders) {
      lines.push(
        [
          this.escapeCsv(order.id),
          this.escapeCsv(order.order_number || ''),
          this.escapeCsv(order.status),
          this.escapeCsv(order.grand_total),
          this.escapeCsv(order.currency),
          this.escapeCsv(order.created_at),
        ].join(',')
      );
    }

    // Payments
    lines.push('');
    lines.push('Payments');
    lines.push('Payment ID,Order ID,Amount,Status,Provider,Created At');
    for (const payment of data.payments) {
      lines.push(
        [
          this.escapeCsv(payment.id),
          this.escapeCsv(payment.order_id || ''),
          this.escapeCsv(payment.amount),
          this.escapeCsv(payment.status),
          this.escapeCsv(payment.provider),
          this.escapeCsv(payment.created_at),
        ].join(',')
      );
    }

    // Invoices
    lines.push('');
    lines.push('Invoices');
    lines.push('Invoice ID,Invoice Number,Order ID,Status,Total,Currency,Issued At');
    for (const invoice of data.invoices) {
      lines.push(
        [
          this.escapeCsv(invoice.id),
          this.escapeCsv(invoice.invoice_number || ''),
          this.escapeCsv(invoice.order_id),
          this.escapeCsv(invoice.status),
          this.escapeCsv(invoice.grand_total),
          this.escapeCsv(invoice.currency),
          this.escapeCsv(invoice.issued_at || ''),
        ].join(',')
      );
    }

    return lines.join('\n');
  }

  /**
   * Convert export data to XML format
   */
  private convertToXml(data: GdprExportData): string {
    const lines: string[] = [];
    lines.push('<?xml version="1.0" encoding="UTF-8"?>');
    lines.push('<gdpr-export>');
    lines.push(`  <exported-at>${data.exported_at}</exported-at>`);

    // Customer
    lines.push('  <customer>');
    lines.push(`    <id>${data.customer.id}</id>`);
    lines.push(`    <email>${this.escapeXml(data.customer.email)}</email>`);
    if (data.customer.name) lines.push(`    <name>${this.escapeXml(data.customer.name)}</name>`);
    if (data.customer.phone)
      lines.push(`    <phone>${this.escapeXml(data.customer.phone)}</phone>`);
    lines.push('  </customer>');

    // Orders
    lines.push('  <orders>');
    for (const order of data.orders) {
      lines.push('    <order>');
      lines.push(`      <id>${order.id}</id>`);
      if (order.order_number)
        lines.push(`      <order-number>${order.order_number}</order-number>`);
      lines.push(`      <status>${order.status}</status>`);
      lines.push(`      <total>${order.grand_total}</total>`);
      lines.push(`      <currency>${order.currency}</currency>`);
      lines.push(`      <created-at>${order.created_at}</created-at>`);
      lines.push('    </order>');
    }
    lines.push('  </orders>');

    // Payments
    lines.push('  <payments>');
    for (const payment of data.payments) {
      lines.push('    <payment>');
      lines.push(`      <id>${payment.id}</id>`);
      if (payment.order_id) lines.push(`      <order-id>${payment.order_id}</order-id>`);
      lines.push(`      <amount>${payment.amount}</amount>`);
      lines.push(`      <status>${payment.status}</status>`);
      lines.push(`      <provider>${payment.provider}</provider>`);
      lines.push(`      <created-at>${payment.created_at}</created-at>`);
      lines.push('    </payment>');
    }
    lines.push('  </payments>');

    // Invoices
    lines.push('  <invoices>');
    for (const invoice of data.invoices) {
      lines.push('    <invoice>');
      lines.push(`      <id>${invoice.id}</id>`);
      if (invoice.invoice_number)
        lines.push(`      <invoice-number>${invoice.invoice_number}</invoice-number>`);
      lines.push(`      <order-id>${invoice.order_id}</order-id>`);
      lines.push(`      <status>${invoice.status}</status>`);
      lines.push(`      <total>${invoice.grand_total}</total>`);
      lines.push(`      <currency>${invoice.currency}</currency>`);
      if (invoice.issued_at) lines.push(`      <issued-at>${invoice.issued_at}</issued-at>`);
      lines.push('    </invoice>');
    }
    lines.push('  </invoices>');

    lines.push('</gdpr-export>');
    return lines.join('\n');
  }

  /**
   * Escape XML special characters
   */
  private escapeXml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }
}

export const gdprService = new GdprService();
