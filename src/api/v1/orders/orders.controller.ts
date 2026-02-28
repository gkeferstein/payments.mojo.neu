/**
 * Orders Controller
 * KISS: Tenant-Isolation passiert im Repository (WHERE tenant_id = ?).
 */

import { Request, Response } from 'express';
import { logger } from '../../../infrastructure/logging/logger';
import { orderService } from '../../../domains/order/services';
import { db } from '../../../infrastructure/database';
import { validationErrorResponse } from '../../../utils/response-helpers';
import { parseMetadata } from '../../../utils/database-helpers';
import {
  extractTenantId,
  validateCurrencyCode,
  validatePositiveInteger,
  validatePositiveNumber,
  validateNonNegativeNumber,
  validatePercentage,
  validateMetadataSize,
  parsePagination,
  parseFieldSelection,
} from '../../../utils/request-helpers';

export class OrdersController {
  /**
   * GET /api/v1/orders
   */
  async listOrders(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = extractTenantId(req);
      
      let pagination: { limit: number; offset: number; page: number };
      try {
        pagination = parsePagination(req.query, 50, 1000);
      } catch (error: any) {
        return validationErrorResponse(res, error.message);
      }

      const fields = parseFieldSelection(req.query.fields as string);

      let query = db('orders');
      if (fields && fields.length > 0) {
        const columnsToSelect = ['id', 'tenant_id', ...fields.filter(f => f !== 'id' && f !== 'tenant_id')];
        query = query.select(columnsToSelect);
      } else {
        query = query.select('*');
      }

      if (tenantId) {
        query = query.where('tenant_id', tenantId);
      }

      const countQuery = db('orders');
      if (tenantId) countQuery.where('tenant_id', tenantId);
      const totalResult = await countQuery.count('* as count').first();
      const total = parseInt((totalResult?.count as string) || '0', 10);

      query = query.orderBy('created_at', 'desc').limit(pagination.limit).offset(pagination.offset);
      const orders = await query;

      const parsedOrders = orders.map((order: any) => ({
        ...order,
        metadata: parseMetadata(order.metadata),
      }));

      res.status(200).json({
        success: true,
        data: parsedOrders,
        meta: { total, page: pagination.page, limit: pagination.limit, offset: pagination.offset, hasMore: pagination.offset + pagination.limit < total },
      });
    } catch (error: any) {
      logger.error('Error listing orders', { error: error.message, tenantId: (req as any).tenantId });
      res.status(500).json({ success: false, error: { message: 'Failed to list orders', code: 'INTERNAL_ERROR' } });
    }
  }

  /**
   * GET /api/v1/orders/:id
   * Get order by ID (tenant isolation via Repository WHERE clause)
   */
  async getOrderById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      if (!id) {
        res.status(400).json({ success: false, error: { message: 'Order ID is required', code: 'MISSING_ORDER_ID' } });
        return;
      }

      const tenantId = extractTenantId(req);
      
      // Repository filtert bereits nach tenantId - keine redundante Prüfung nötig
      const order = await orderService.getOrderByIdWithItems(id, tenantId);
      if (!order) {
        res.status(404).json({ success: false, error: { message: 'Order not found', code: 'ORDER_NOT_FOUND' } });
        return;
      }

      res.status(200).json({ success: true, data: order });
    } catch (error: any) {
      logger.error('Error getting order by ID', { error: error.message, orderId: req.params.id });
      res.status(500).json({ success: false, error: { message: 'Failed to get order', code: 'INTERNAL_ERROR' } });
    }
  }

  /**
   * POST /api/v1/orders
   * Create a new order (automatically creates draft invoice)
   */
  async createOrder(req: Request, res: Response): Promise<void> {
    try {
      const input = req.body;
      const tenantId = extractTenantId(req);
      const apiKeyInfo = (req as any).apiKeyInfo;

      // Validate tenant ID is present for API key authentication
      if (!tenantId && apiKeyInfo) {
        return validationErrorResponse(res, 'Tenant ID is required');
      }

      // Validate source
      if (!input.source || typeof input.source !== 'string' || input.source.length === 0) {
        return validationErrorResponse(res, 'source is required and must be a non-empty string');
      }

      // Validate source_order_id
      if (!input.source_order_id || typeof input.source_order_id !== 'string' || input.source_order_id.length === 0) {
        return validationErrorResponse(res, 'source_order_id is required and must be a non-empty string');
      }

      // Validate items if provided
      if (input.items && Array.isArray(input.items)) {
        // Validate at least one item is required
        if (input.items.length === 0) {
          return validationErrorResponse(res, 'At least one item is required');
        }

        for (let i = 0; i < input.items.length; i++) {
          const item = input.items[i];
          
          // Validate item name
          if (!item.name || typeof item.name !== 'string' || item.name.length === 0) {
            return validationErrorResponse(res, `items[${i}].name is required and must be a non-empty string`);
          }

          // Validate quantity
          try {
            item.quantity = validatePositiveInteger(item.quantity, `items[${i}].quantity`);
          } catch (error: any) {
            return validationErrorResponse(res, error.message);
          }

          // Validate unit_price
          try {
            item.unit_price = validatePositiveNumber(item.unit_price, `items[${i}].unit_price`);
          } catch (error: any) {
            return validationErrorResponse(res, error.message);
          }

          // Validate tax_rate if provided (0-100)
          if (item.tax_rate !== null && item.tax_rate !== undefined) {
            try {
              item.tax_rate = validatePercentage(item.tax_rate, `items[${i}].tax_rate`);
            } catch (error: any) {
              return validationErrorResponse(res, error.message);
            }
          }
        }
      }

      // Validate metadata size (max 64KB to prevent DoS)
      try {
        validateMetadataSize(input.metadata);
      } catch (error: any) {
        return validationErrorResponse(res, error.message);
      }

      // Validate totals if provided
      if (input.subtotal !== undefined) {
        try {
          input.subtotal = validateNonNegativeNumber(input.subtotal, 'subtotal');
        } catch (error: any) {
          return validationErrorResponse(res, error.message);
        }
      }

      if (input.grand_total !== undefined) {
        try {
          input.grand_total = validateNonNegativeNumber(input.grand_total, 'grand_total');
        } catch (error: any) {
          return validationErrorResponse(res, error.message);
        }
      }

      // Validate currency if provided
      if (input.currency) {
        try {
          input.currency = validateCurrencyCode(input.currency);
        } catch (error: any) {
          return validationErrorResponse(res, error.message);
        }
      }

      const order = await orderService.createOrder(input, tenantId);

      logger.info('Order created via API', {
        orderId: order.id,
        source: order.source,
        sourceOrderId: order.source_order_id,
        tenantId,
      });

      res.status(201).json({
        success: true,
        data: order,
      });
    } catch (error: any) {
      logger.error('Error creating order', { error: error.message, stack: error.stack });
      res.status(500).json({
        success: false,
        error: { message: error.message || 'Failed to create order', code: 'INTERNAL_ERROR' },
      });
    }
  }

  /**
   * PATCH /api/v1/orders/:id/status
   * Update order status (triggers automatic invoice actions)
   */
  async updateOrderStatus(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const { status } = req.body;
      const apiKeyInfo = (req as any).apiKeyInfo;
      const changedBy = apiKeyInfo ? `api_key:${apiKeyInfo.name || apiKeyInfo.id}` : 'system';

      if (!id) return validationErrorResponse(res, 'Order ID is required');
      if (!status) return validationErrorResponse(res, 'Status is required');

      const validStatuses = ['pending', 'processing', 'completed', 'paid', 'cancelled', 'refunded'];
      if (!validStatuses.includes(status)) {
        return validationErrorResponse(res, `Invalid status. Must be one of: ${validStatuses.join(', ')}`);
      }

      const tenantId = extractTenantId(req);

      // Repository filtert nach tenantId - existingOrder ist null wenn nicht gefunden ODER falsche tenant_id
      const existingOrder = await orderService.getOrderById(id, tenantId);
      if (!existingOrder) {
        res.status(404).json({ success: false, error: { message: 'Order not found', code: 'ORDER_NOT_FOUND' } });
        return;
      }

      if (existingOrder.is_readonly) {
        res.status(403).json({ success: false, error: { message: 'Cannot update read-only order.', code: 'READONLY_ORDER' } });
        return;
      }

      const order = await orderService.updateOrderStatus(id, status, changedBy, undefined, tenantId);
      logger.info('Order status updated via API', { orderId: id, newStatus: status, changedBy });
      res.status(200).json({ success: true, data: order });
    } catch (error: any) {
      logger.error('Error updating order status', { error: error.message, orderId: req.params.id });
      if (error.message?.includes('read-only')) {
        res.status(403).json({ success: false, error: { message: error.message, code: 'READONLY_ORDER' } });
        return;
      }
      res.status(500).json({ success: false, error: { message: error.message || 'Failed to update', code: 'INTERNAL_ERROR' } });
    }
  }

  /**
   * GET /api/v1/orders/by-source/:source/:sourceOrderId
   * Get order by source (tenant isolation via Service)
   */
  async getOrderBySource(req: Request, res: Response): Promise<void> {
    try {
      const { source, sourceOrderId } = req.params;
      if (!source || !sourceOrderId) {
        res.status(400).json({ success: false, error: { message: 'Source and source order ID are required', code: 'MISSING_PARAMETERS' } });
        return;
      }

      const tenantId = extractTenantId(req);
      const order = await orderService.findBySource(source, sourceOrderId, tenantId);
      if (!order) {
        res.status(404).json({ success: false, error: { message: 'Order not found', code: 'ORDER_NOT_FOUND' } });
        return;
      }

      res.status(200).json({ success: true, data: order });
    } catch (error: any) {
      logger.error('Error getting order by source', { error: error.message });
      res.status(500).json({ success: false, error: { message: 'Failed to get order by source', code: 'INTERNAL_ERROR' } });
    }
  }

  /**
   * GET /api/v1/orders/:id/history
   */
  async getOrderHistory(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      if (!id) {
        res.status(400).json({
          success: false,
          error: { message: 'Order ID is required', code: 'MISSING_ORDER_ID' },
        });
        return;
      }

      res.status(200).json({ success: true, data: [] });
    } catch (error: any) {
      logger.error('Error getting order history', { error: error.message });
      res.status(500).json({
        success: false,
        error: { message: 'Failed to get order history', code: 'INTERNAL_ERROR' },
      });
    }
  }
}

export const ordersController = new OrdersController();
