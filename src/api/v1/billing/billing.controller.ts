/**
 * Billing Controller
 * Unified Billing API for auth.mojo integration
 * 
 * This implements the standardized billing endpoints that auth.mojo
 * aggregates from all MOJO services.
 */

import { Request, Response } from 'express';
import { db } from '../../../infrastructure/database';
import { logger } from '../../../infrastructure/logging/logger';
import { invoiceService } from '../../../domains/invoice/services/invoice.service';
import { pdfService } from '../../../domains/invoice/services/pdf.service';

// Types matching the Unified Billing API spec
interface BillingSubscription {
  id: string;
  service: string;
  product_name: string;
  status: 'active' | 'canceled' | 'past_due' | 'trialing';
  interval: 'month' | 'year' | 'one_time';
  amount: number; // Cents
  currency: string;
  current_period_start: string;
  current_period_end: string;
  cancel_at_period_end: boolean;
  created_at: string;
}

interface BillingInvoice {
  id: string;
  service: string;
  number: string;
  status: 'draft' | 'open' | 'paid' | 'void' | 'uncollectible';
  amount: number; // Cents
  currency: string;
  description: string;
  issued_at: string;
  paid_at: string | null;
  pdf_url: string;
}

export class BillingController {
  /**
   * GET /api/v1/billing/subscriptions
   * List subscriptions for a user or organization
   */
  async listSubscriptions(req: Request, res: Response): Promise<void> {
    try {
      const { user_id, org_id } = req.query;
      const tenantId = (req as any).tenantId || org_id as string;
      const userId = (req as any).userId || user_id as string;

      if (!tenantId && !userId) {
        res.status(400).json({
          success: false,
          error: { message: 'user_id or org_id is required', code: 'VALIDATION_ERROR' },
        });
        return;
      }

      // Query recurring orders (subscriptions) from orders table
      // Use subquery for first item name to avoid duplicate rows
      let query = db('orders')
        .select(
          'orders.*',
          db.raw(`(
            SELECT name FROM order_items 
            WHERE order_items.order_id = orders.id 
            LIMIT 1
          ) as product_name`)
        )
        .where(function() {
          // Subscriptions are orders with subscription metadata or recurring source
          this.whereRaw("orders.metadata->>'subscription' IS NOT NULL")
            .orWhereRaw("orders.metadata->>'recurring' = 'true'")
            .orWhere('orders.source', 'like', '%subscription%')
            .orWhereIn('orders.status', ['active', 'trialing', 'past_due']);
        });

      if (tenantId) {
        query = query.where('orders.tenant_id', tenantId);
      }

      // Note: In a full implementation, we'd also filter by customer_id linked to user_id
      
      const orders = await query.orderBy('orders.created_at', 'desc').limit(100);

      // Transform to BillingSubscription format
      const subscriptions: BillingSubscription[] = orders.map((order: any) => {
        const metadata = typeof order.metadata === 'string' 
          ? JSON.parse(order.metadata || '{}')
          : order.metadata || {};

        // Determine subscription status
        let status: BillingSubscription['status'] = 'active';
        if (order.status === 'cancelled' || order.status === 'canceled') {
          status = 'canceled';
        } else if (order.status === 'past_due' || order.status === 'overdue') {
          status = 'past_due';
        } else if (order.status === 'trialing' || order.status === 'trial') {
          status = 'trialing';
        }

        // Determine interval
        let interval: BillingSubscription['interval'] = 'month';
        if (metadata.interval === 'year' || metadata.billing_period === 'yearly') {
          interval = 'year';
        } else if (metadata.interval === 'one_time' || !metadata.recurring) {
          interval = 'one_time';
        }

        // Calculate period dates
        const createdAt = new Date(order.created_at);
        const periodStart = metadata.current_period_start || order.created_at;
        let periodEnd = metadata.current_period_end;
        if (!periodEnd) {
          const endDate = new Date(createdAt);
          if (interval === 'year') {
            endDate.setFullYear(endDate.getFullYear() + 1);
          } else if (interval === 'month') {
            endDate.setMonth(endDate.getMonth() + 1);
          }
          periodEnd = endDate.toISOString();
        }

        return {
          id: order.id,
          service: 'payments',
          product_name: order.product_name || metadata.product_name || 'MOJO Payments Subscription',
          status,
          interval,
          amount: Math.round((order.grand_total || 0) * 100), // Convert to cents
          currency: order.currency || 'EUR',
          current_period_start: periodStart,
          current_period_end: periodEnd,
          cancel_at_period_end: metadata.cancel_at_period_end || false,
          created_at: order.created_at,
        };
      });

      res.status(200).json({
        success: true,
        data: subscriptions,
      });
    } catch (error: any) {
      logger.error('Error listing billing subscriptions', { error: error.message });
      res.status(500).json({
        success: false,
        error: { message: 'Failed to list subscriptions', code: 'INTERNAL_ERROR' },
      });
    }
  }

  /**
   * POST /api/v1/billing/subscriptions/:id/cancel
   * Cancel a subscription (at period end)
   */
  async cancelSubscription(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const tenantId = (req as any).tenantId;

      // Find the order/subscription
      let query = db('orders').where('id', id);
      if (tenantId) {
        query = query.where('tenant_id', tenantId);
      }
      const order = await query.first();

      if (!order) {
        res.status(404).json({
          success: false,
          error: { message: 'Subscription not found', code: 'NOT_FOUND' },
        });
        return;
      }

      // Update metadata to mark as canceling at period end
      const metadata = typeof order.metadata === 'string'
        ? JSON.parse(order.metadata || '{}')
        : order.metadata || {};
      
      metadata.cancel_at_period_end = true;
      metadata.canceled_at = new Date().toISOString();

      await db('orders')
        .where('id', id)
        .update({
          metadata: JSON.stringify(metadata),
          updated_at: new Date(),
        });

      logger.info('Subscription marked for cancellation', { 
        subscriptionId: id, 
        tenantId,
      });

      res.status(200).json({
        success: true,
        data: { id, cancel_at_period_end: true },
      });
    } catch (error: any) {
      logger.error('Error canceling subscription', { 
        error: error.message, 
        subscriptionId: req.params.id,
      });
      res.status(500).json({
        success: false,
        error: { message: 'Failed to cancel subscription', code: 'INTERNAL_ERROR' },
      });
    }
  }

  /**
   * POST /api/v1/billing/subscriptions/:id/resume
   * Resume a canceled subscription
   */
  async resumeSubscription(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const tenantId = (req as any).tenantId;

      // Find the order/subscription
      let query = db('orders').where('id', id);
      if (tenantId) {
        query = query.where('tenant_id', tenantId);
      }
      const order = await query.first();

      if (!order) {
        res.status(404).json({
          success: false,
          error: { message: 'Subscription not found', code: 'NOT_FOUND' },
        });
        return;
      }

      // Update metadata to remove cancellation
      const metadata = typeof order.metadata === 'string'
        ? JSON.parse(order.metadata || '{}')
        : order.metadata || {};
      
      metadata.cancel_at_period_end = false;
      delete metadata.canceled_at;

      await db('orders')
        .where('id', id)
        .update({
          metadata: JSON.stringify(metadata),
          updated_at: new Date(),
        });

      logger.info('Subscription resumed', { 
        subscriptionId: id, 
        tenantId,
      });

      res.status(200).json({
        success: true,
        data: { id, cancel_at_period_end: false },
      });
    } catch (error: any) {
      logger.error('Error resuming subscription', { 
        error: error.message, 
        subscriptionId: req.params.id,
      });
      res.status(500).json({
        success: false,
        error: { message: 'Failed to resume subscription', code: 'INTERNAL_ERROR' },
      });
    }
  }

  /**
   * GET /api/v1/billing/invoices
   * List invoices for a user or organization
   */
  async listInvoices(req: Request, res: Response): Promise<void> {
    try {
      const { org_id, limit } = req.query;
      const tenantId = (req as any).tenantId || org_id as string;
      const maxResults = limit ? parseInt(limit as string, 10) : 50;

      if (!tenantId) {
        res.status(400).json({
          success: false,
          error: { message: 'org_id (tenant) is required', code: 'VALIDATION_ERROR' },
        });
        return;
      }

      // Query invoices
      const invoices = await db('invoices')
        .where('tenant_id', tenantId)
        .whereIn('status', ['issued', 'paid', 'cancelled', 'draft'])
        .orderBy('created_at', 'desc')
        .limit(maxResults);

      // Transform to BillingInvoice format
      const billingInvoices: BillingInvoice[] = invoices.map((invoice: any) => {
        // Map internal status to billing API status
        let status: BillingInvoice['status'] = 'draft';
        if (invoice.status === 'paid') {
          status = 'paid';
        } else if (invoice.status === 'issued') {
          status = 'open';
        } else if (invoice.status === 'cancelled' || invoice.status === 'voided') {
          status = 'void';
        }

        return {
          id: invoice.id,
          service: 'payments',
          number: invoice.invoice_number || `INV-${invoice.id.slice(0, 8).toUpperCase()}`,
          status,
          amount: Math.round((invoice.grand_total || 0) * 100), // Convert to cents
          currency: invoice.currency || 'EUR',
          description: invoice.description || `Rechnung ${invoice.invoice_number || invoice.id.slice(0, 8)}`,
          issued_at: invoice.issued_at || invoice.created_at,
          paid_at: invoice.paid_at || null,
          pdf_url: `${process.env.API_BASE_URL || 'http://localhost:3000'}/api/v1/billing/invoices/${invoice.id}/pdf`,
        };
      });

      res.status(200).json({
        success: true,
        data: billingInvoices,
      });
    } catch (error: any) {
      logger.error('Error listing billing invoices', { error: error.message });
      res.status(500).json({
        success: false,
        error: { message: 'Failed to list invoices', code: 'INTERNAL_ERROR' },
      });
    }
  }

  /**
   * GET /api/v1/billing/invoices/:id/pdf
   * Download invoice PDF
   */
  async downloadInvoicePdf(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      const invoice = await invoiceService.getInvoiceById(id);

      if (!invoice) {
        res.status(404).json({
          success: false,
          error: { message: 'Invoice not found', code: 'NOT_FOUND' },
        });
        return;
      }

      // Generate PDF if not exists
      if (!invoice.pdf_path) {
        const pdfPath = await pdfService.generateInvoicePdf(invoice);
        invoice.pdf_path = pdfPath;
      }

      const pdfBuffer = await pdfService.readPdfBuffer(invoice.pdf_path);

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${invoice.invoice_number || 'invoice'}.pdf"`
      );
      res.send(pdfBuffer);
    } catch (error: any) {
      logger.error('Error downloading billing invoice PDF', {
        error: error.message,
        invoiceId: req.params.id,
      });
      res.status(500).json({
        success: false,
        error: { message: 'Failed to download invoice PDF', code: 'INTERNAL_ERROR' },
      });
    }
  }

  /**
   * GET /api/v1/billing/info
   * Get billing service information
   */
  async getServiceInfo(_req: Request, res: Response): Promise<void> {
    try {
      res.status(200).json({
        success: true,
        data: {
          service: 'payments',
          display_name: 'MOJO Payments',
          billing_enabled: true,
          support_email: 'billing@payments.mojo-institut.de',
          features: [
            'subscriptions',
            'invoices',
            'pdf_export',
            'datev_export',
          ],
          version: '1.0.0',
        },
      });
    } catch (error: any) {
      logger.error('Error getting billing info', { error: error.message });
      res.status(500).json({
        success: false,
        error: { message: 'Failed to get billing info', code: 'INTERNAL_ERROR' },
      });
    }
  }
}

export const billingController = new BillingController();

