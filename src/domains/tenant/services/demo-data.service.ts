/**
 * Demo Data Service
 * 
 * Creates realistic sample data for new tenants during onboarding.
 * This helps users understand the dashboard and features before
 * connecting their real payment provider.
 * 
 * Demo data is:
 * - Automatically created when a new tenant is created
 * - Clearly marked with is_demo = true
 * - Automatically deleted when tenant becomes ACTIVE
 */

import { db } from '../../../infrastructure/database';
import { logger } from '../../../infrastructure/logging/logger';
import { createId } from '../../../utils/id';
import { invoiceService } from '../../invoice/services';
import { LedgerEntryType, LedgerEntryStatus } from '../../ledger/models';

// Demo customer data - realistic German names
const DEMO_CUSTOMERS = [
  { 
    name: 'Max Mustermann', 
    email: 'max.mustermann@beispiel.de',
    metadata: { source: 'demo', city: 'Berlin' }
  },
  { 
    name: 'Lisa Schmidt', 
    email: 'lisa.schmidt@beispiel.de',
    metadata: { source: 'demo', city: 'München' }
  },
  { 
    name: 'Thomas Weber', 
    email: 'thomas.weber@beispiel.de',
    metadata: { source: 'demo', city: 'Hamburg' }
  },
  { 
    name: 'Anna Müller', 
    email: 'anna.mueller@beispiel.de',
    metadata: { source: 'demo', city: 'Köln' }
  },
  { 
    name: 'Peter Klein', 
    email: 'peter.klein@beispiel.de',
    metadata: { source: 'demo', city: 'Frankfurt' }
  },
];

// Platform fee configuration (matches statement.service.ts)
const PLATFORM_FEE_PERCENT = 3.9;
const PLATFORM_FEE_FIXED_CENTS = 50; // 0.50€ fixed fee per transaction

/**
 * Calculate platform fee for a given amount
 * Fee = (amount × 3.9%) + 0.50€
 */
function calculatePlatformFee(grossAmount: number): number {
  const percentageFee = grossAmount * (PLATFORM_FEE_PERCENT / 100);
  const percentageFeeCents = Math.ceil(percentageFee * 100);
  const finalFeeCents = percentageFeeCents + PLATFORM_FEE_FIXED_CENTS;
  return finalFeeCents / 100;
}

/**
 * Calculate processor fee (simplified - typically 0.30€ + 1.4% for Stripe)
 */
function calculateProcessorFee(grossAmount: number): number {
  return 0.30 + grossAmount * 0.014; // Simplified model
}

// Demo product/order data - coaching/course business context
// Orders are distributed across multiple months for statement demo data
const DEMO_ORDERS = [
  {
    source: 'woocommerce',
    status: 'completed',
    items: [{ name: 'Online-Kurs: Erfolgreich starten', quantity: 1, price: 197.00 }],
    total: 197.00,
    customerIndex: 0,
    daysAgo: 2, // Current month
  },
  {
    source: 'woocommerce',
    status: 'completed',
    items: [{ name: 'VIP Coaching Paket', quantity: 1, price: 497.00 }],
    total: 497.00,
    customerIndex: 1,
    daysAgo: 5, // Current month
  },
  {
    source: 'woocommerce',
    status: 'processing',
    items: [{ name: 'Gruppen-Workshop', quantity: 1, price: 89.00 }],
    total: 89.00,
    customerIndex: 2,
    daysAgo: 1, // Current month
  },
  {
    source: 'woocommerce',
    status: 'completed',
    items: [
      { name: 'E-Book: Mindset Mastery', quantity: 1, price: 29.90 },
      { name: 'Workbook (Printversion)', quantity: 1, price: 19.90 },
    ],
    total: 49.80,
    customerIndex: 3,
    daysAgo: 35, // Last month
  },
  {
    source: 'woocommerce',
    status: 'completed',
    items: [{ name: 'Jahres-Mitgliedschaft Premium', quantity: 1, price: 588.00 }],
    total: 588.00,
    customerIndex: 4,
    daysAgo: 65, // 2 months ago
  },
  {
    source: 'woocommerce',
    status: 'pending',
    items: [{ name: 'Einzel-Coaching Session', quantity: 2, price: 150.00 }],
    total: 300.00,
    customerIndex: 0,
    daysAgo: 0,
  },
  // Additional orders for more realistic statement data
  {
    source: 'woocommerce',
    status: 'completed',
    items: [{ name: 'Starter-Paket', quantity: 1, price: 99.00 }],
    total: 99.00,
    customerIndex: 1,
    daysAgo: 40, // Last month
  },
  {
    source: 'woocommerce',
    status: 'completed',
    items: [{ name: 'Premium Upgrade', quantity: 1, price: 249.00 }],
    total: 249.00,
    customerIndex: 2,
    daysAgo: 70, // 2 months ago
  },
  {
    source: 'woocommerce',
    status: 'completed',
    items: [{ name: 'Workshop-Ticket', quantity: 2, price: 79.00 }],
    total: 158.00,
    customerIndex: 3,
    daysAgo: 95, // 3 months ago
  },
];

export class DemoDataService {
  /**
   * Create demo data for a new tenant
   * Called automatically when a new tenant is created
   */
  async createDemoData(tenantId: string): Promise<{
    customersCreated: number;
    ordersCreated: number;
    paymentsCreated: number;
    invoicesCreated: number;
    ledgerEntriesCreated: number;
  }> {
    logger.info('Creating demo data for tenant', { tenantId });

    const trx = await db.transaction();
    
    try {
      // Check if demo data already exists (and hasn't been cleared)
      const tenant = await trx('tenants').where({ id: tenantId }).first();
      
      // KISS: Prüfe ob tatsächlich Demo-Daten in der DB existieren (nicht nur Flag)
      const [existingDemoCustomers] = await trx('customers')
        .where({ tenant_id: tenantId, is_demo: true })
        .count('id as count');
      const [existingDemoOrders] = await trx('orders')
        .where({ tenant_id: tenantId, is_demo: true })
        .count('id as count');
      
      const hasActualDemoData = Number(existingDemoCustomers?.count || 0) > 0 || Number(existingDemoOrders?.count || 0) > 0;
      
      // KISS: Nur überspringen, wenn TATSÄCHLICH Demo-Daten existieren (nicht nur Flag)
      // Das Flag kann `true` sein, auch wenn die Demo-Daten-Erstellung fehlgeschlagen ist
      if (hasActualDemoData) {
        logger.info('Demo data already exists for tenant', { 
          tenantId, 
          hasFlag: tenant?.demo_data_created && !tenant?.demo_data_cleared_at,
          hasActualData: hasActualDemoData,
          customerCount: existingDemoCustomers?.count || 0,
          orderCount: existingDemoOrders?.count || 0,
        });
        await trx.rollback();
        return { customersCreated: 0, ordersCreated: 0, paymentsCreated: 0, invoicesCreated: 0, ledgerEntriesCreated: 0 };
      }
      
      // KISS: Wenn Flag gesetzt ist, aber keine tatsächlichen Daten existieren, 
      // bedeutet das, dass die Demo-Daten-Erstellung fehlgeschlagen ist - versuche es erneut
      if (tenant?.demo_data_created && !tenant?.demo_data_cleared_at && !hasActualDemoData) {
        logger.info('Demo data flag is set but no actual demo data found - retrying demo data creation', {
          tenantId,
        });
        // Setze Flag zurück, damit wir erneut versuchen können
        await trx('tenants').where({ id: tenantId }).update({
          demo_data_created: false,
          demo_data_created_at: null,
        });
      }

      // Create demo customers - KISS: Überschreibe bestehende Demo-Kunden oder überspringe Duplikate
      const customerIds: string[] = [];
      for (const customer of DEMO_CUSTOMERS) {
        // Prüfe ob Kunde mit dieser E-Mail bereits existiert (Demo oder nicht)
        const existingCustomer = await trx('customers')
          .where({ tenant_id: tenantId, email: customer.email })
          .first();
        
        if (existingCustomer) {
          // Kunde existiert bereits - markiere als Demo, wenn noch nicht
          if (!existingCustomer.is_demo) {
            await trx('customers')
              .where({ id: existingCustomer.id })
              .update({ is_demo: true, updated_at: new Date() });
          }
          customerIds.push(existingCustomer.id);
          continue;
        }
        
        // Neuer Kunde - erstelle
        const customerId = createId();
        // Parse name into first_name and last_name
        const nameParts = customer.name.split(' ');
        const firstName = nameParts[0] || '';
        const lastName = nameParts.slice(1).join(' ') || '';
        
        try {
          await trx('customers').insert({
            id: customerId,
            tenant_id: tenantId, // Required for tenant isolation
            email: customer.email,
            name: customer.name,
            first_name: firstName,
            last_name: lastName,
            metadata: JSON.stringify(customer.metadata),
            is_demo: true,
            created_at: new Date(),
            updated_at: new Date(),
          });
          customerIds.push(customerId);
        } catch (error: any) {
          // Kunde wurde zwischenzeitlich erstellt (Race Condition) - finde ihn
          if (error.message?.includes('duplicate key') || error.message?.includes('unique constraint')) {
            const foundCustomer = await trx('customers')
              .where({ tenant_id: tenantId, email: customer.email })
              .first();
            if (foundCustomer) {
              await trx('customers')
                .where({ id: foundCustomer.id })
                .update({ is_demo: true, updated_at: new Date() });
              customerIds.push(foundCustomer.id);
            } else {
              logger.warn('Failed to create demo customer and could not find existing', {
                tenantId,
                email: customer.email,
                error: error.message,
              });
            }
          } else {
            throw error; // Re-throw other errors
          }
        }
      }

      // Create demo orders with payments, ledger entries, and invoices
      let paymentsCreated = 0;
      let ledgerEntriesCreated = 0;
      const orderIdsWithStatus: Array<{ id: string; status: string }> = [];
      const paymentIdsForLedger: Array<{ id: string; orderId: string; amount: number; date: Date }> = [];
      
      for (const orderData of DEMO_ORDERS) {
        const orderId = createId();
        const customerId = customerIds[orderData.customerIndex];
        const customer = DEMO_CUSTOMERS[orderData.customerIndex];
        const orderDate = new Date();
        orderDate.setDate(orderDate.getDate() - orderData.daysAgo);
        
        // Store order ID and status for invoice creation
        orderIdsWithStatus.push({ id: orderId, status: orderData.status });

        // Parse customer name for billing information
        const nameParts = customer.name.split(' ');
        const firstName = nameParts[0] || '';
        const lastName = nameParts.slice(1).join(' ') || '';

        // Create order with billing information in metadata for invoice creation
        await trx('orders').insert({
          id: orderId,
          tenant_id: tenantId,
          customer_id: customerId,
          source: orderData.source,
          source_order_id: `DEMO-${Math.random().toString(36).substring(2, 10).toUpperCase()}`,
          status: orderData.status,
          currency: 'EUR',
          subtotal: orderData.total,
          tax_total: 0,
          shipping_total: 0,
          discount_total: 0,
          grand_total: orderData.total,
          metadata: JSON.stringify({
            demo: true,
            items: orderData.items,
            billing_email: customer.email,
            billing_first_name: firstName,
            billing_last_name: lastName,
            billing_company: '',
            billing_phone: '',
            billing_address_1: '',
            billing_address_2: '',
            billing_city: '',
            billing_postcode: '',
            billing_state: '',
            billing_country: 'DE',
          }),
          is_demo: true,
          created_at: orderDate,
          updated_at: orderDate,
        });

        // Create order items
        for (let i = 0; i < orderData.items.length; i++) {
          const item = orderData.items[i];
          await trx('order_items').insert({
            id: createId(),
            tenant_id: tenantId, // KISS: tenant_id ist NOT NULL - muss gesetzt werden
            order_id: orderId,
            name: item.name,
            quantity: item.quantity,
            unit_price: item.price,
            tax_rate: 0,
            total_price: item.price * item.quantity,
            metadata: JSON.stringify({ demo: true }),
            created_at: orderDate,
            updated_at: orderDate,
          });
        }

        // Create payment for completed/processing orders
        if (orderData.status === 'completed' || orderData.status === 'processing') {
          const paymentId = createId();
          const paymentStatus = orderData.status === 'completed' ? 'succeeded' : 'processing';
          
          await trx('payments').insert({
            id: paymentId,
            order_id: orderId,
            tenant_id: tenantId,
            amount: orderData.total,
            currency: 'EUR',
            provider: 'stripe',
            provider_reference: `demo_pi_${Math.random().toString(36).substring(2, 15)}`,
            status: paymentStatus,
            metadata: JSON.stringify({ demo: true }),
            is_demo: true,
            created_at: orderDate,
            updated_at: orderDate,
            completed_at: orderData.status === 'completed' ? orderDate : null,
          });
          paymentsCreated++;
          
          // Store payment info for ledger entry creation (only for succeeded payments)
          if (paymentStatus === 'succeeded') {
            paymentIdsForLedger.push({
              id: paymentId,
              orderId: orderId,
              amount: orderData.total,
              date: orderDate,
            });
          }
        }
      }

      // Create ledger entries for succeeded payments (before committing transaction)
      for (const paymentInfo of paymentIdsForLedger) {
        const grossAmount = paymentInfo.amount;
        const platformFee = calculatePlatformFee(grossAmount);
        const processorFee = calculateProcessorFee(grossAmount);
        const netAmount = grossAmount - platformFee - processorFee;
        
        await trx('ledger_entries').insert({
          id: createId(), // ✅ KISS: CUID wird im Code generiert (konsistent mit anderen Tabellen)
          tenant_id: tenantId,
          payment_id: paymentInfo.id,
          order_id: paymentInfo.orderId,
          entry_type: LedgerEntryType.PAYMENT,
          gross_amount: grossAmount,
          platform_fee_amount: platformFee,
          processor_fee_amount: processorFee,
          net_amount_to_tenant: netAmount,
          currency: 'EUR',
          status: LedgerEntryStatus.COMPLETED,
          metadata: JSON.stringify({
            demo: true,
            description: `Demo payment for order ${paymentInfo.orderId}`,
          }),
          created_at: paymentInfo.date,
          updated_at: paymentInfo.date,
          completed_at: paymentInfo.date,
        });
        ledgerEntriesCreated++;
      }

      // Commit transaction first to ensure orders are available for invoice creation
      await trx.commit();

      // Create invoices for all demo orders (outside transaction to allow invoice service to work)
      let invoicesCreated = 0;
      for (const { id: orderId, status } of orderIdsWithStatus) {
        try {
          // Create invoice from order
          const invoice = await invoiceService.createInvoiceFromOrder(orderId, 'system:demo');
          
          // Mark invoice as demo in metadata
          await db('invoices')
            .where({ id: invoice.id })
            .update({
              metadata: JSON.stringify({
                ...(typeof invoice.metadata === 'string' ? JSON.parse(invoice.metadata) : invoice.metadata || {}),
                demo: true,
              }),
            });

          // Finalize invoice for completed/paid orders
          if (status === 'completed' || status === 'paid') {
            try {
              await invoiceService.finalizeInvoice(invoice.id, 'system:demo');
            } catch (error: any) {
              logger.warn('Failed to finalize demo invoice', {
                invoiceId: invoice.id,
                orderId,
                error: error.message,
              });
            }
          }

          invoicesCreated++;
        } catch (error: any) {
          logger.warn('Failed to create invoice for demo order', {
            tenantId,
            orderId,
            error: error.message,
          });
          // Continue with other orders even if one fails
        }
      }

      // Mark tenant as having demo data (if transaction wasn't already committed)
      if (!trx.isCompleted()) {
        await trx('tenants').where({ id: tenantId }).update({
          demo_data_created: true,
          demo_data_created_at: new Date(),
          updated_at: new Date(),
        });
        await trx.commit();
      } else {
        // Transaction already committed, update tenant separately
        await db('tenants').where({ id: tenantId }).update({
          demo_data_created: true,
          demo_data_created_at: new Date(),
          updated_at: new Date(),
        });
      }

      logger.info('Demo data created successfully', {
        tenantId,
        customersCreated: customerIds.length,
        ordersCreated: DEMO_ORDERS.length,
        paymentsCreated,
        invoicesCreated,
        ledgerEntriesCreated,
      });

      return {
        customersCreated: customerIds.length,
        ordersCreated: DEMO_ORDERS.length,
        paymentsCreated,
        invoicesCreated,
        ledgerEntriesCreated,
      };
    } catch (error) {
      await trx.rollback();
      logger.error('Failed to create demo data', {
        tenantId,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Delete all demo data for a tenant
   * Called automatically when tenant transitions to ACTIVE status
   */
  async clearDemoData(tenantId: string): Promise<{
    customersDeleted: number;
    ordersDeleted: number;
    paymentsDeleted: number;
    invoicesDeleted: number;
    ledgerEntriesDeleted: number;
  }> {
    logger.info('Clearing demo data for tenant', { tenantId });

    const trx = await db.transaction();

    try {
      // Delete demo ledger entries first (they reference payments)
      const ledgerResult = await trx('ledger_entries')
        .where({ tenant_id: tenantId })
        .whereRaw("metadata::text LIKE '%\"demo\":true%'")
        .del();

      // Delete demo payments
      const paymentsResult = await trx('payments')
        .where({ tenant_id: tenantId, is_demo: true })
        .del();

      // Get demo order IDs for this tenant
      const demoOrders = await trx('orders')
        .where({ tenant_id: tenantId, is_demo: true })
        .select('id');
      const orderIds = demoOrders.map(o => o.id);

      // Delete demo invoices (by order_id or by metadata.demo = true)
      let invoicesResult = 0;
      if (orderIds.length > 0) {
        invoicesResult = await trx('invoices')
          .whereIn('order_id', orderIds)
          .del();
      }

      // Delete order items for demo orders
      if (orderIds.length > 0) {
        await trx('order_items')
          .whereIn('order_id', orderIds)
          .del();
      }

      // Delete demo orders
      const ordersResult = await trx('orders')
        .where({ tenant_id: tenantId, is_demo: true })
        .del();

      // Delete demo customers for this tenant (only if they have no real orders)
      // First, find demo customers that have real orders
      const customersWithRealOrders = await trx('customers')
        .where({ tenant_id: tenantId, is_demo: true })
        .whereIn('id', function() {
          this.select('customer_id')
            .from('orders')
            .where({ tenant_id: tenantId, is_demo: false });
        })
        .select('id');
      
      const protectedCustomerIds = customersWithRealOrders.map(c => c.id);

      // Delete demo customers that don't have real orders
      let customersResult = 0;
      if (protectedCustomerIds.length > 0) {
        customersResult = await trx('customers')
          .where({ tenant_id: tenantId, is_demo: true })
          .whereNotIn('id', protectedCustomerIds)
          .del();
      } else {
        customersResult = await trx('customers')
          .where({ tenant_id: tenantId, is_demo: true })
          .del();
      }

      // Update tenant to mark demo data as cleared and reset demo_data_created flag
      await trx('tenants').where({ id: tenantId }).update({
        demo_data_created: false,
        demo_data_cleared_at: new Date(),
        updated_at: new Date(),
      });

      await trx.commit();

      logger.info('Demo data cleared successfully', {
        tenantId,
        customersDeleted: customersResult,
        ordersDeleted: ordersResult,
        paymentsDeleted: paymentsResult,
        invoicesDeleted: invoicesResult,
        ledgerEntriesDeleted: ledgerResult,
      });

      return {
        customersDeleted: customersResult,
        ordersDeleted: ordersResult,
        paymentsDeleted: paymentsResult,
        invoicesDeleted: invoicesResult,
        ledgerEntriesDeleted: ledgerResult,
      };
    } catch (error) {
      await trx.rollback();
      logger.error('Failed to clear demo data', {
        tenantId,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Check if a tenant has demo data
   */
  async hasDemoData(tenantId: string): Promise<boolean> {
    const tenant = await db('tenants')
      .where({ id: tenantId })
      .select('demo_data_created', 'demo_data_cleared_at')
      .first();

    if (!tenant) return false;

    // Has demo data if created but not cleared
    return tenant.demo_data_created && !tenant.demo_data_cleared_at;
  }

  /**
   * Get demo data stats for a tenant
   * KISS: hasDemoData ist nur true, wenn tatsächlich Demo-Daten existieren
   * Prüft direkt in der DB, nicht nur das Flag
   */
  async getDemoDataStats(tenantId: string): Promise<{
    hasDemoData: boolean;
    demoOrderCount: number;
    demoCustomerCount: number;
    demoRevenue: number;
  }> {
    // KISS: Prüfe direkt in der DB, ob Demo-Daten existieren (nicht nur Flag)
    // Das Flag kann falsch sein, wenn Demo-Daten manuell gelöscht oder beim Erstellen Fehler aufgetreten sind
    // KISS: Separate queries für count und sum, da Knex bei Aggregationen manchmal Probleme hat
    // KISS: Knex gibt count als String zurück (z.B. "9") oder als BigInt/String-Kombination
    const orderCountResult = await db('orders')
      .where({ tenant_id: tenantId, is_demo: true })
      .count('id as count')
      .first();
    
    const orderRevenueResult = await db('orders')
      .where({ tenant_id: tenantId, is_demo: true })
      .sum('grand_total as revenue')
      .first();

    const customerCountResult = await db('customers')
      .where({ tenant_id: tenantId, is_demo: true })
      .count('id as count')
      .first();

    // KISS: Knex gibt count/sum als String zurück (z.B. "9", "2226.80") oder BigInt
    // Parse sicher mit parseInt/parseFloat
    const orderCountRaw = orderCountResult?.count;
    const customerCountRaw = customerCountResult?.count;
    const revenueRaw = orderRevenueResult?.revenue;
    
    // Handle BigInt, String, or Number
    const demoOrderCount = typeof orderCountRaw === 'bigint' 
      ? Number(orderCountRaw)
      : parseInt(String(orderCountRaw || '0'), 10);
    
    const demoCustomerCount = typeof customerCountRaw === 'bigint'
      ? Number(customerCountRaw)
      : parseInt(String(customerCountRaw || '0'), 10);
    
    const demoRevenue = typeof revenueRaw === 'bigint'
      ? Number(revenueRaw)
      : parseFloat(String(revenueRaw || '0'));

    // KISS: hasDemoData ist nur true, wenn tatsächlich Demo-Daten existieren
    const hasDemoData = demoOrderCount > 0 || demoCustomerCount > 0;

    // Wenn Demo-Daten existieren, aber Flag nicht gesetzt → Flag aktualisieren (für Konsistenz)
    if (hasDemoData) {
      const tenant = await db('tenants').where({ id: tenantId }).first();
      if (!tenant?.demo_data_created || tenant?.demo_data_cleared_at) {
        await db('tenants').where({ id: tenantId }).update({
          demo_data_created: true,
          demo_data_created_at: tenant?.demo_data_created_at || new Date(),
          demo_data_cleared_at: null,
          updated_at: new Date(),
        });
      }
    }

    const result = {
      hasDemoData,
      demoOrderCount,
      demoCustomerCount,
      demoRevenue,
    };

    // Debug logging in development (use info so we can see it)
    if (process.env.NODE_ENV === 'development') {
      logger.info('Demo data stats retrieved', {
        tenantId,
        ...result,
        orderCountRaw,
        orderRevenueRaw: revenueRaw,
        customerCountRaw,
        orderCountResult: orderCountResult?.count,
        orderRevenueResult: orderRevenueResult?.revenue,
        customerCountResult: customerCountResult?.count,
      });
    }

    return result;
  }
}

export const demoDataService = new DemoDataService();

