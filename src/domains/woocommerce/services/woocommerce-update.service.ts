/**
 * WooCommerce Update Service
 * Updates WooCommerce order status via REST API after payment completion
 */

import { logger } from '../../../infrastructure/logging/logger';
import { tenantChannelConfigService } from '../../tenant/services/tenant-channel-config.service';

export class WooCommerceUpdateService {
  /**
   * Update WooCommerce order status after successful payment
   * @param tenantId - Tenant ID
   * @param wcOrderId - WooCommerce order ID
   * @param status - New status ('processing' | 'completed' | 'failed')
   * @param transactionId - Transaction ID from payment provider
   */
  async updateOrderStatus(
    tenantId: string,
    wcOrderId: number,
    status: 'processing' | 'completed' | 'failed',
    transactionId?: string
  ): Promise<void> {
    try {
      // Get WooCommerce configuration
      const config = await tenantChannelConfigService.getChannelConfig(tenantId, 'woocommerce');
      if (!config?.base_url) {
        throw new Error('WooCommerce configuration not found or base_url not configured');
      }

      // Get decrypted API credentials
      const apiKey = await tenantChannelConfigService.getDecryptedConsumerKey(tenantId, 'woocommerce');
      const apiSecret = await tenantChannelConfigService.getDecryptedConsumerSecret(tenantId, 'woocommerce');

      if (!apiKey || !apiSecret) {
        throw new Error('WooCommerce API credentials not configured');
      }

      const baseUrl = config.base_url.replace(/\/$/, '');
      const authHeader = 'Basic ' + Buffer.from(`${apiKey}:${apiSecret}`).toString('base64');

      // Prepare update data
      const updateData: any = {
        status,
      };

      if (transactionId) {
        updateData.transaction_id = transactionId;
      }

      logger.info('Updating WooCommerce order status', {
        tenantId,
        wcOrderId,
        status,
        transactionId,
      });

      // Update order via WooCommerce REST API
      const response = await fetch(`${baseUrl}/wp-json/wc/v3/orders/${wcOrderId}`, {
        method: 'PUT',
        headers: {
          'Authorization': authHeader,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updateData),
      });

      if (!response.ok) {
        const errorText = await response.text();
        logger.error('WooCommerce API error', {
          tenantId,
          wcOrderId,
          status: response.status,
          error: errorText,
        });
        throw new Error(`WooCommerce API error: ${response.status} - ${errorText}`);
      }

      const updatedOrder = await response.json() as { status: string };
      logger.info('WooCommerce order updated successfully', {
        tenantId,
        wcOrderId,
        status,
        wcStatus: updatedOrder.status,
      });
    } catch (error: any) {
      logger.error('Failed to update WooCommerce order', {
        tenantId,
        wcOrderId,
        status,
        error: error.message,
        stack: error.stack,
      });
      throw error;
    }
  }
}

export const woocommerceUpdateService = new WooCommerceUpdateService();
