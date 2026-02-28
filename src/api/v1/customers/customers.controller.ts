/**
 * Customers Controller
 * KISS: Tenant-Isolation passiert im Repository (WHERE tenant_id = ?).
 */

import { Request, Response } from 'express';
import { logger } from '../../../infrastructure/logging/logger';
import { customerService } from '../../../domains/customer/services';
import { db } from '../../../infrastructure/database';
import { successResponse, validationErrorResponse } from '../../../utils/response-helpers';
import { extractTenantId } from '../../../utils/request-helpers';

export class CustomersController {
  /**
   * GET /api/v1/customers
   */
  async listCustomers(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = extractTenantId(req);
      if (!tenantId) {
        res.status(400).json({ success: false, error: { message: 'Tenant ID is required', code: 'MISSING_TENANT_ID' } });
        return;
      }

      const { search, limit = '100' } = req.query;
      const limitNum = Math.min(parseInt(limit as string, 10) || 100, 500);

      let query = db('customers').where('tenant_id', tenantId).orderBy('created_at', 'desc').limit(limitNum);

      if (search && typeof search === 'string' && search.trim()) {
        const searchTerm = `%${search.trim().toLowerCase()}%`;
        query = query.where((builder) => {
          builder
            .whereRaw('LOWER(email) LIKE ?', [searchTerm])
            .orWhereRaw('LOWER(first_name) LIKE ?', [searchTerm])
            .orWhereRaw('LOWER(last_name) LIKE ?', [searchTerm])
            .orWhereRaw('LOWER(company) LIKE ?', [searchTerm]);
        });
      }

      const customers = await query;
      const parsedCustomers = customers.map((c: any) => ({
        ...c,
        metadata: typeof c.metadata === 'string' ? JSON.parse(c.metadata) : c.metadata,
      }));

      res.status(200).json({ success: true, data: parsedCustomers, meta: { total: parsedCustomers.length, limit: limitNum } });
    } catch (error: any) {
      logger.error('Error listing customers', { error: error.message });
      res.status(500).json({ success: false, error: { message: 'Failed to list customers', code: 'INTERNAL_ERROR' } });
    }
  }

  /**
   * GET /api/v1/customers/:id
   */
  async getCustomerById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      if (!id) return validationErrorResponse(res, 'Customer ID is required');

      const tenantId = extractTenantId(req);
      // KISS: Service sollte mit tenantId filtern - hier noch alte Logik (Customer-Service erweitern)
      const customer = await customerService.getCustomerById(id, tenantId);
      if (!customer) {
        res.status(404).json({ success: false, error: { message: 'Customer not found', code: 'CUSTOMER_NOT_FOUND' } });
        return;
      }

      successResponse(res, customer);
    } catch (error: any) {
      logger.error('Error getting customer', { error: error.message, customerId: req.params.id });
      res.status(500).json({ success: false, error: { message: 'Failed to get customer', code: 'INTERNAL_ERROR' } });
    }
  }

  /**
   * GET /api/v1/customers/:id/orders
   */
  async getCustomerOrders(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      if (!id) return validationErrorResponse(res, 'Customer ID is required');

      const tenantId = extractTenantId(req);
      const customer = await customerService.getCustomerById(id, tenantId);
      if (!customer) {
        res.status(404).json({ success: false, error: { message: 'Customer not found', code: 'CUSTOMER_NOT_FOUND' } });
        return;
      }

      let query = db('orders').where('customer_id', id).orderBy('created_at', 'desc').limit(100);
      if (tenantId) query = query.where('tenant_id', tenantId);

      const orders = await query;
      const parsedOrders = orders.map((o: any) => ({
        ...o,
        metadata: typeof o.metadata === 'string' ? JSON.parse(o.metadata) : o.metadata,
      }));

      res.status(200).json({ success: true, data: parsedOrders, meta: { total: parsedOrders.length, customer_id: id } });
    } catch (error: any) {
      logger.error('Error getting customer orders', { error: error.message, customerId: req.params.id });
      res.status(500).json({ success: false, error: { message: 'Failed to get customer orders', code: 'INTERNAL_ERROR' } });
    }
  }

  /**
   * POST /api/v1/customers
   */
  async createCustomer(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = extractTenantId(req);
      const input = req.body;

      if (!tenantId) {
        res.status(400).json({ success: false, error: { message: 'Tenant ID is required', code: 'MISSING_TENANT_ID' } });
        return;
      }
      if (!input.email) return validationErrorResponse(res, 'Email is required');

      const customer = await customerService.createOrUpdateCustomerForTenant(input, tenantId);
      logger.info('Customer created/updated via API', { customerId: customer.id, email: customer.email, tenantId });
      res.status(201).json({ success: true, data: customer });
    } catch (error: any) {
      logger.error('Error creating customer', { error: error.message });
      res.status(500).json({ success: false, error: { message: error.message || 'Failed to create customer', code: 'INTERNAL_ERROR' } });
    }
  }

  /**
   * PUT /api/v1/customers/:id
   */
  async updateCustomer(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      if (!id) return validationErrorResponse(res, 'Customer ID is required');

      const tenantId = extractTenantId(req);
      const input = req.body;

      const existingCustomer = await customerService.getCustomerById(id, tenantId);
      if (!existingCustomer) {
        res.status(404).json({ success: false, error: { message: 'Customer not found', code: 'CUSTOMER_NOT_FOUND' } });
        return;
      }

      const { customerRepository } = await import('../../../domains/customer/repositories');
      const updatedCustomer = await customerRepository.update(id, input);

      if (!updatedCustomer) {
        res.status(500).json({ success: false, error: { message: 'Failed to update customer', code: 'UPDATE_FAILED' } });
        return;
      }

      logger.info('Customer updated via API', { customerId: id, tenantId });
      res.status(200).json({ success: true, data: updatedCustomer });
    } catch (error: any) {
      logger.error('Error updating customer', { error: error.message, customerId: req.params.id });
      res.status(500).json({ success: false, error: { message: error.message || 'Failed to update customer', code: 'INTERNAL_ERROR' } });
    }
  }
}

export const customersController = new CustomersController();

