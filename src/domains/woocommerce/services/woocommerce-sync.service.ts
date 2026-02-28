/**
 * WooCommerce Sync Service
 * Fetches orders from WooCommerce REST API and imports them into the Payment Hub
 * Uses Pull-based approach instead of Webhooks
 */

import { logger } from '../../../infrastructure/logging/logger';
import { orderService } from '../../order/services';
import { CreateOrderInput } from '../../order/models';
import { tenantChannelConfigService } from '../../tenant/services/tenant-channel-config.service';
import { customerService } from '../../customer/services';
import { db } from '../../../infrastructure/database';

interface WooCommerceOrder {
  id: number;
  status: string;
  currency: string;
  date_created: string;
  date_modified: string;
  total: string;
  total_tax: string;
  shipping_total: string;
  discount_total: string;
  line_items: Array<{
    id: number;
    name: string;
    product_id: number;
    variation_id: number;
    quantity: number;
    subtotal: string;
    subtotal_tax: string;
    total: string;
    total_tax: string;
    sku: string;
    price: number;
    tax_class?: string;
  }>;
  billing: {
    first_name: string;
    last_name: string;
    email: string;
    phone: string;
    company: string;
    address_1: string;
    address_2: string;
    city: string;
    state: string;
    postcode: string;
    country: string;
  };
  shipping: {
    first_name: string;
    last_name: string;
    company: string;
    address_1: string;
    address_2: string;
    city: string;
    state: string;
    postcode: string;
    country: string;
  };
  customer_id: number;
  payment_method: string;
  payment_method_title: string;
  transaction_id: string;
  customer_note: string;
  meta_data: Array<{
    id: number;
    key: string;
    value: string;
  }>;
}

interface SyncResult {
  imported: number;
  updated: number;
  errors: number;
  lastSyncTime: Date;
}

export class WooCommerceSyncService {
  private readonly tableName = 'tenant_channel_configs';

  /**
   * Map WooCommerce order status to Payment Hub order status
   */
  private mapWooCommerceStatus(wcStatus: string): string {
    const statusMap: Record<string, string> = {
      'pending': 'pending',
      'processing': 'processing',
      'on-hold': 'on-hold',
      'completed': 'completed',
      'cancelled': 'cancelled',
      'refunded': 'refunded',
      'failed': 'failed',
    };

    return statusMap[wcStatus] || 'pending';
  }

  /**
   * Convert WooCommerce order to Payment Hub order format
   */
  private mapWooCommerceOrderToPaymentHub(wcOrder: WooCommerceOrder, _tenantId: string): CreateOrderInput {
    // Calculate subtotal from line items
    const subtotal = wcOrder.line_items.reduce((sum, item) => {
      return sum + parseFloat(item.subtotal || '0');
    }, 0);

    // Map line items
    const items = wcOrder.line_items.map((item) => {
      const unitPrice = item.price || (parseFloat(item.subtotal || '0') / item.quantity);
      const taxRate = parseFloat(item.subtotal || '0') > 0
        ? parseFloat(item.subtotal_tax || '0') / parseFloat(item.subtotal || '1')
        : 0;

      return {
        name: item.name,
        sku: item.sku || undefined,
        quantity: item.quantity,
        unit_price: unitPrice,
        tax_rate: taxRate,
        description: undefined,
        metadata: {
          woocommerce_item_id: item.id,
          product_id: item.product_id,
          variation_id: item.variation_id || undefined,
        },
      };
    });

    // Extract metadata from WooCommerce meta_data
    const metadata: Record<string, any> = {
      woocommerce_order_id: wcOrder.id,
      woocommerce_customer_id: wcOrder.customer_id || undefined,
      order_key: undefined, // Not available in REST API
      payment_method: wcOrder.payment_method,
      payment_method_title: wcOrder.payment_method_title,
      transaction_id: wcOrder.transaction_id || undefined,
      billing_first_name: wcOrder.billing.first_name,
      billing_last_name: wcOrder.billing.last_name,
      billing_email: wcOrder.billing.email,
      billing_phone: wcOrder.billing.phone,
      billing_company: wcOrder.billing.company,
      billing_address_1: wcOrder.billing.address_1,
      billing_address_2: wcOrder.billing.address_2,
      billing_city: wcOrder.billing.city,
      billing_postcode: wcOrder.billing.postcode,
      billing_state: wcOrder.billing.state,
      billing_country: wcOrder.billing.country,
      shipping_first_name: wcOrder.shipping.first_name,
      shipping_last_name: wcOrder.shipping.last_name,
      shipping_company: wcOrder.shipping.company,
      shipping_address_1: wcOrder.shipping.address_1,
      shipping_address_2: wcOrder.shipping.address_2,
      shipping_city: wcOrder.shipping.city,
      shipping_postcode: wcOrder.shipping.postcode,
      shipping_state: wcOrder.shipping.state,
      shipping_country: wcOrder.shipping.country,
      customer_note: wcOrder.customer_note || undefined,
    };

    // Add meta_data to metadata
    wcOrder.meta_data.forEach((meta) => {
      metadata[`wc_meta_${meta.key}`] = meta.value;
    });

    return {
      source: 'woocommerce',
      source_order_id: String(wcOrder.id),
      status: this.mapWooCommerceStatus(wcOrder.status),
      currency: wcOrder.currency,
      items,
      subtotal: subtotal,
      tax_total: parseFloat(wcOrder.total_tax || '0'),
      shipping_total: parseFloat(wcOrder.shipping_total || '0'),
      discount_total: parseFloat(wcOrder.discount_total || '0'),
      grand_total: parseFloat(wcOrder.total || '0'),
      metadata,
      is_readonly: true, // Mark as read-only - managed externally
    };
  }

  /**
   * Get last sync time for a tenant
   */
  private async getLastSyncTime(tenantId: string): Promise<Date> {
    try {
      const config = await db(this.tableName)
        .where({ tenant_id: tenantId, channel: 'woocommerce' })
        .select('config')
        .first();

      if (config?.config) {
        const parsedConfig = typeof config.config === 'string' ? JSON.parse(config.config) : config.config;
        if (parsedConfig.last_sync_time) {
          return new Date(parsedConfig.last_sync_time);
        }
      }
    } catch (error) {
      logger.error('Error getting last sync time', { tenantId, error });
    }

    // Default: sync last 24 hours
    return new Date(Date.now() - 24 * 60 * 60 * 1000);
  }

  /**
   * Update last sync time
   */
  private async updateLastSyncTime(tenantId: string, syncTime: Date): Promise<void> {
    try {
      const config = await db(this.tableName)
        .where({ tenant_id: tenantId, channel: 'woocommerce' })
        .select('config')
        .first();

      const currentConfig = config?.config
        ? (typeof config.config === 'string' ? JSON.parse(config.config) : config.config)
        : {};

      await db(this.tableName)
        .where({ tenant_id: tenantId, channel: 'woocommerce' })
        .update({
          config: JSON.stringify({
            ...currentConfig,
            last_sync_time: syncTime.toISOString(),
          }),
          updated_at: new Date(),
        });
    } catch (error) {
      logger.error('Error updating last sync time', { tenantId, error });
    }
  }

  /**
   * Fetch orders from WooCommerce REST API
   */
  private async fetchOrdersFromWooCommerce(
    baseUrl: string,
    apiKey: string,
    apiSecret: string,
    after: Date
  ): Promise<WooCommerceOrder[]> {
    const baseUrlClean = baseUrl.replace(/\/$/, '');
    const authHeader = 'Basic ' + Buffer.from(`${apiKey}:${apiSecret}`).toString('base64');
    
    // Format date for WooCommerce API (ISO 8601)
    const afterFormatted = after.toISOString();

    let allOrders: WooCommerceOrder[] = [];
    let page = 1;
    const perPage = 100;
    let hasMore = true;

    while (hasMore) {
      const url = `${baseUrlClean}/wp-json/wc/v3/orders?after=${encodeURIComponent(afterFormatted)}&per_page=${perPage}&page=${page}&orderby=date&order=asc`;
      
      logger.info('Fetching WooCommerce orders', {
        url,
        page,
        after: afterFormatted,
      });

      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Authorization': authHeader,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`WooCommerce API error: ${response.status} - ${errorText}`);
      }

      const orders = await response.json() as WooCommerceOrder[];
      allOrders = allOrders.concat(orders);

      // Check if there are more pages
      const totalPages = parseInt(response.headers.get('x-wp-totalpages') || '1', 10);
      hasMore = page < totalPages;
      page++;

      // Safety limit
      if (page > 100) {
        logger.warn('Reached page limit (100), stopping sync', { tenantId: 'unknown' });
        break;
      }
    }

    return allOrders;
  }

  /**
   * Sync orders from WooCommerce for a specific tenant
   */
  async syncOrders(tenantId: string): Promise<SyncResult> {
    const result: SyncResult = {
      imported: 0,
      updated: 0,
      errors: 0,
      lastSyncTime: new Date(),
    };

    try {
      // Get WooCommerce configuration
      const config = await tenantChannelConfigService.getChannelConfig(tenantId, 'woocommerce');
      if (!config) {
        throw new Error('WooCommerce configuration not found');
      }

      if (!config.base_url) {
        throw new Error('WooCommerce base_url not configured');
      }

      // Get decrypted credentials
      const apiKey = await tenantChannelConfigService.getDecryptedConsumerKey(tenantId, 'woocommerce');
      const apiSecret = await tenantChannelConfigService.getDecryptedConsumerSecret(tenantId, 'woocommerce');

      if (!apiKey || !apiSecret) {
        throw new Error('WooCommerce API credentials not configured');
      }

      // Get last sync time
      const lastSync = await this.getLastSyncTime(tenantId);

      // Get sync mode settings
      const configData = config.config || {};
      const shadowMode = configData.shadow_mode !== false; // Default: shadow mode
      const invoiceModeEnabledAt = configData.invoice_mode_enabled_at 
        ? new Date(configData.invoice_mode_enabled_at) 
        : null;

      // Fetch orders from WooCommerce
      logger.info('Starting WooCommerce sync', {
        tenantId,
        baseUrl: config.base_url,
        after: lastSync.toISOString(),
        shadowMode,
        invoiceModeEnabledAt: invoiceModeEnabledAt?.toISOString() || null,
      });

      const wcOrders = await this.fetchOrdersFromWooCommerce(
        config.base_url,
        apiKey,
        apiSecret,
        lastSync
      );

      logger.info('Fetched WooCommerce orders', {
        tenantId,
        count: wcOrders.length,
      });

      // Import each order
      for (const wcOrder of wcOrders) {
        try {
          const orderInput = this.mapWooCommerceOrderToPaymentHub(wcOrder, tenantId);

          // Create or update customer if billing email is available
          let customerId: string | undefined;
          const billingEmail = wcOrder.billing.email?.trim();
          
          if (billingEmail) {
            try {
              const customer = await customerService.createOrUpdateCustomerForTenant(
                {
                  email: billingEmail,
                  first_name: wcOrder.billing.first_name || undefined,
                  last_name: wcOrder.billing.last_name || undefined,
                  phone: wcOrder.billing.phone || undefined,
                  company: wcOrder.billing.company || undefined,
                  address_line1: wcOrder.billing.address_1 || undefined,
                  address_line2: wcOrder.billing.address_2 || undefined,
                  city: wcOrder.billing.city || undefined,
                  postal_code: wcOrder.billing.postcode || undefined,
                  country: wcOrder.billing.country || undefined,
                  metadata: {
                    woocommerce_customer_id: wcOrder.customer_id || undefined,
                  },
                },
                tenantId
              );
              customerId = customer.id;
              
              logger.debug('Customer created/updated for WooCommerce order', {
                tenantId,
                wcOrderId: wcOrder.id,
                customerId,
                email: billingEmail,
              });
            } catch (customerError: any) {
              // Log but don't fail the order import
              logger.warn('Failed to create/update customer for WooCommerce order', {
                tenantId,
                wcOrderId: wcOrder.id,
                email: billingEmail,
                error: customerError.message,
              });
            }
          } else {
            logger.debug('WooCommerce order without billing email - skipping customer creation', {
              tenantId,
              wcOrderId: wcOrder.id,
            });
          }

          // Add customer_id to order input if available
          if (customerId) {
            orderInput.customer_id = customerId;
          }

          // Determine if we should skip invoice creation
          // - Always skip in shadow mode
          // - In invoice mode: only create invoices for orders created AFTER invoice mode was enabled
          let skipInvoice = shadowMode;
          if (!shadowMode && invoiceModeEnabledAt) {
            const wcOrderCreatedAt = new Date(wcOrder.date_created);
            if (wcOrderCreatedAt < invoiceModeEnabledAt) {
              skipInvoice = true; // Historical order, skip invoice
              logger.debug('Skipping invoice for historical order', {
                wcOrderId: wcOrder.id,
                orderCreatedAt: wcOrderCreatedAt.toISOString(),
                invoiceModeEnabledAt: invoiceModeEnabledAt.toISOString(),
              });
            }
          }

          // Check if order already exists
          const existing = await orderService.findBySource(
            'woocommerce',
            String(wcOrder.id),
            tenantId
          );

          if (existing) {
            // Update status if changed
            if (orderInput.status && orderInput.status !== existing.status) {
              await orderService.updateOrderStatus(
                existing.id,
                orderInput.status as any,
                'woocommerce:sync'
              );
              result.updated++;
            }
          } else {
            // Create new order (idempotent via source + source_order_id)
            await orderService.createOrder(
              { ...orderInput, skip_invoice: skipInvoice },
              tenantId
            );
            result.imported++;
          }
        } catch (error: any) {
          logger.error('Error importing WooCommerce order', {
            tenantId,
            wcOrderId: wcOrder.id,
            error: error.message,
          });
          result.errors++;
        }
      }

      // Update last sync time
      await this.updateLastSyncTime(tenantId, result.lastSyncTime);

      logger.info('WooCommerce sync completed', {
        tenantId,
        ...result,
      });

      // Update test status
      if (result.errors === 0) {
        await tenantChannelConfigService.updateTestStatus(tenantId, 'woocommerce', 'success', 'Sync erfolgreich');
      } else {
        await tenantChannelConfigService.updateTestStatus(
          tenantId,
          'woocommerce',
          'failed',
          `${result.errors} Fehler beim Sync`
        );
      }

      return result;
    } catch (error: any) {
      logger.error('Error syncing WooCommerce orders', {
        tenantId,
        error: error.message,
        stack: error.stack,
      });

      await tenantChannelConfigService.updateTestStatus(
        tenantId,
        'woocommerce',
        'failed',
        error.message
      );

      throw error;
    }
  }
}

export const woocommerceSyncService = new WooCommerceSyncService();

