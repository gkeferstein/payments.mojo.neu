/**
 * Stats Controller
 * Handles HTTP requests for statistics and analytics endpoints
 */

import { Request, Response } from 'express';
import { logger } from '../../../infrastructure/logging/logger';
import { statsService } from '../../../domains/stats/services/stats.service';
import { tenantService } from '../../../domains/tenant/services';
import { stripeConnectService } from '../../../domains/tenant/services/stripe-connect.service';

export interface StatsQueryParams {
  from_date?: string;
  to_date?: string;
  group_by?: 'day' | 'week' | 'month';
  channels?: string[];
  tenant_id?: string;
}

export class StatsController {
  /**
   * GET /api/v1/stats/payments
   * Get aggregated payment statistics
   * Security: Tenant isolation enforced
   */
  async getPaymentStats(req: Request, res: Response): Promise<void> {
    try {
      const params = this.parseQueryParams(req);

      // SECURITY: Apply tenant filter for non-platform admins
      // CRITICAL: Never allow cross-tenant data access
      const user = (req as any).user;
      if (user && !user.is_platform_admin) {
        if (!user.tenant_id) {
          logger.warn('User without tenant_id attempted to access stats', {
            userId: user.id,
            path: req.path,
          });
          res.status(403).json({
            success: false,
            error: {
              message: 'Tenant context required',
              code: 'FORBIDDEN',
            },
          });
          return;
        }
        params.tenant_id = user.tenant_id;
      }

      // Validate date range to prevent excessive queries
      if (params.from_date && params.to_date) {
        const fromDate = new Date(params.from_date);
        const toDate = new Date(params.to_date);
        const daysDiff = Math.ceil((toDate.getTime() - fromDate.getTime()) / (1000 * 60 * 60 * 24));
        
        // Limit to max 2 years to prevent performance issues
        if (daysDiff > 730) {
          res.status(400).json({
            success: false,
            error: {
              message: 'Date range cannot exceed 2 years',
              code: 'INVALID_DATE_RANGE',
            },
          });
          return;
        }
        
        if (fromDate > toDate) {
          res.status(400).json({
            success: false,
            error: {
              message: 'from_date must be before to_date',
              code: 'INVALID_DATE_RANGE',
            },
          });
          return;
        }
      }

      const stats = await statsService.getPaymentStats(params);

      res.status(200).json({
        success: true,
        data: stats,
      });
    } catch (error: any) {
      logger.error('Error getting payment stats', {
        error: error.message,
        stack: error.stack,
        tenantId: (req as any).user?.tenant_id,
      });
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to get payment statistics',
          code: 'INTERNAL_ERROR',
        },
      });
    }
  }

  /**
   * GET /api/v1/stats/orders
   * Get aggregated order statistics
   * Security: Tenant isolation enforced
   */
  async getOrderStats(req: Request, res: Response): Promise<void> {
    try {
      const params = this.parseQueryParams(req);

      // SECURITY: Apply tenant filter for non-platform admins
      const user = (req as any).user;
      if (user && !user.is_platform_admin) {
        if (!user.tenant_id) {
          res.status(403).json({
            success: false,
            error: {
              message: 'Tenant context required',
              code: 'FORBIDDEN',
            },
          });
          return;
        }
        params.tenant_id = user.tenant_id;
      }

      // Validate date range
      if (params.from_date && params.to_date) {
        const fromDate = new Date(params.from_date);
        const toDate = new Date(params.to_date);
        const daysDiff = Math.ceil((toDate.getTime() - fromDate.getTime()) / (1000 * 60 * 60 * 24));
        
        if (daysDiff > 730) {
          res.status(400).json({
            success: false,
            error: {
              message: 'Date range cannot exceed 2 years',
              code: 'INVALID_DATE_RANGE',
            },
          });
          return;
        }
        
        if (fromDate > toDate) {
          res.status(400).json({
            success: false,
            error: {
              message: 'from_date must be before to_date',
              code: 'INVALID_DATE_RANGE',
            },
          });
          return;
        }
      }

      const stats = await statsService.getOrderStats(params);

      res.status(200).json({
        success: true,
        data: stats,
      });
    } catch (error: any) {
      logger.error('Error getting order stats', {
        error: error.message,
        stack: error.stack,
        tenantId: (req as any).user?.tenant_id,
      });
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to get order statistics',
          code: 'INTERNAL_ERROR',
        },
      });
    }
  }

  /**
   * GET /api/v1/stats/overview
   * Get combined overview statistics
   */
  async getOverviewStats(req: Request, res: Response): Promise<void> {
    try {
      const params = this.parseQueryParams(req);

      // Apply tenant filter for non-platform admins
      const user = (req as any).user;
      if (user && !user.is_platform_admin && user.tenant_id) {
        params.tenant_id = user.tenant_id;
      }

      const stats = await statsService.getOverviewStats(params);

      res.status(200).json({
        success: true,
        data: stats,
      });
    } catch (error: any) {
      logger.error('Error getting overview stats', {
        error: error.message,
        stack: error.stack,
      });
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to get overview statistics',
          code: 'INTERNAL_ERROR',
        },
      });
    }
  }

  /**
   * GET /api/v1/stats/dashboard
   * Get dashboard statistics (optimized for dashboard page)
   * PERFORMANCE: Single optimized query instead of loading all orders/payments
   */
  async getDashboardStats(req: Request, res: Response): Promise<void> {
    const params: StatsQueryParams = {};
    try {
      // SECURITY: Apply tenant filter for non-platform admins
      const user = (req as any).user;
      if (user && !user.is_platform_admin) {
        if (!user.tenant_id) {
          res.status(403).json({
            success: false,
            error: {
              message: 'Tenant context required',
              code: 'FORBIDDEN',
            },
          });
          return;
        }
        params.tenant_id = user.tenant_id;
      } else if ((req as any).tenantId) {
        // Support X-Tenant-Id header
        params.tenant_id = (req as any).tenantId;
      }

      const stats = await statsService.getDashboardStats(params);

      res.status(200).json({
        success: true,
        data: stats,
      });
    } catch (error: any) {
      logger.error('Error getting dashboard stats', {
        error: error.message,
        errorName: error.name,
        errorCode: error.code,
        stack: error.stack,
        tenantId: (req as any).user?.tenant_id || (req as any).tenantId,
        params: params || {},
      });
      res.status(500).json({
        success: false,
        error: {
          message: process.env.NODE_ENV === 'development' ? `Failed to get dashboard statistics: ${error.message}` : 'Failed to get dashboard statistics',
          code: 'INTERNAL_ERROR',
        },
      });
    }
  }

  /**
   * GET /api/v1/stats/dashboard-complete
   * Get all dashboard data in one request (stats, tenant info, balance)
   * PERFORMANCE: Reduces 3 requests to 1, ~60-70% faster loading
   */
  async getDashboardComplete(req: Request, res: Response): Promise<void> {
    const user = (req as any).user;
    let tenantId: string | null = null;
    try {

      // SECURITY: Get tenant ID from user or header
      if (user && !user.is_platform_admin) {
        if (!user.tenant_id) {
          res.status(403).json({
            success: false,
            error: {
              message: 'Tenant context required',
              code: 'FORBIDDEN',
            },
          });
          return;
        }
        tenantId = user.tenant_id;
      } else if ((req as any).tenantId) {
        tenantId = (req as any).tenantId;
      } else {
        // Try to get from X-Tenant-Id header
        const headerTenantId = req.headers['x-tenant-id'] as string;
        if (headerTenantId && headerTenantId !== 'platform') {
          tenantId = headerTenantId;
        }
      }

      if (!tenantId || tenantId === 'platform') {
        res.status(403).json({
          success: false,
          error: {
            message: 'Tenant context required',
            code: 'FORBIDDEN',
          },
        });
        return;
      }

      // Fetch all data in parallel for maximum performance
      const [stats, tenant, balanceData] = await Promise.all([
        // Get dashboard stats
        statsService.getDashboardStats({ tenant_id: tenantId }),
        // Get tenant info (supports CUID, UUID, and Clerk org ID)
        this.getTenantInfoSafely(tenantId),
        // Get balance (may return null if no Stripe account - that's ok)
        this.getBalanceSafely(tenantId, req),
      ]);

      res.status(200).json({
        success: true,
        data: {
          stats,
          tenant,
          balance: balanceData,
        },
      });
    } catch (error: any) {
      const finalTenantId = (req as any).user?.tenant_id || (req as any).tenantId || tenantId;
      logger.error('Error getting complete dashboard data', {
        error: error.message,
        errorName: error.name,
        errorCode: error.code,
        stack: error.stack,
        tenantId: finalTenantId,
        userId: (req as any).user?.id,
        user: (req as any).user ? { id: (req as any).user.id, tenant_id: (req as any).user.tenant_id, is_platform_admin: (req as any).user.is_platform_admin } : null,
        headers: {
          'x-tenant-id': req.headers['x-tenant-id'],
        },
      });
      res.status(500).json({
        success: false,
        error: {
          message: process.env.NODE_ENV === 'development' ? `Failed to get dashboard data: ${error.message}` : 'Failed to get dashboard data',
          code: 'INTERNAL_ERROR',
        },
      });
    }
  }

  /**
   * Helper: Get tenant info safely (supports CUID, UUID, and Clerk org ID)
   */
  private async getTenantInfoSafely(tenantId: string): Promise<any | null> {
    try {
      let tenant;
      if (tenantId.startsWith('org_')) {
        tenant = await tenantService.getTenantByClerkOrgId(tenantId);
      } else {
        tenant = await tenantService.getTenantById(tenantId);
      }

      if (!tenant) {
        logger.debug('Tenant not found in getTenantInfoSafely', { tenantId });
        return null;
      }

      // Get Stripe onboarding status if account exists
      let stripeOnboardingStatus = null;
      if (tenant.stripe_connected_account_id) {
        try {
          stripeOnboardingStatus = await stripeConnectService.getAccountStatus(
            tenant.stripe_connected_account_id
          );
        } catch (error) {
          // Ignore errors - account might not be fully set up
          logger.debug('Could not get Stripe account status', { error });
        }
      }

      return {
        id: tenant.id,
        name: tenant.name,
        stripe_connected_account_id: tenant.stripe_connected_account_id || undefined,
        stripe_onboarding_status: stripeOnboardingStatus,
        status: tenant.status || 'active',
      };
    } catch (error: any) {
      logger.warn('Error getting tenant info', { 
        error: error.message,
        errorName: error.name,
        errorCode: error.code,
        stack: error.stack,
        tenantId 
      });
      return null;
    }
  }

  /**
   * Helper: Get balance safely (returns null if no Stripe account or error)
   */
  private async getBalanceSafely(tenantId: string, req: Request): Promise<any | null> {
    try {
      let tenant;
      if (tenantId.startsWith('org_')) {
        tenant = await tenantService.getTenantByClerkOrgId(tenantId);
      } else {
        tenant = await tenantService.getTenantById(tenantId);
      }
      
      if (!tenant) {
        logger.debug('Tenant not found in getBalanceSafely', { tenantId });
        return null;
      }

      // Check if Platform Admin in Platform View
      const isPlatformAdmin = (req as any).isPlatformAdmin || false;
      const headerTenantId = (req.headers['x-tenant-id'] || req.headers['X-Tenant-Id']) as string | undefined;
      const isPlatformView = !headerTenantId || headerTenantId === 'platform';

      // Platform Admin in Platform View → Use Parent Account
      if (isPlatformAdmin && isPlatformView) {
        const { StripeAccountResolver } = await import('../../../domains/tenant/services/stripe-account-resolver.service');
        const config = StripeAccountResolver.getStripeAccountConfig(null, true, true);
        
        const balance = await config.stripeInstance.balance.retrieve();
        const payouts = await config.stripeInstance.payouts.list({ limit: 10 });
        
        const balanceData = {
          available: balance.available.map(b => ({
            amount: b.amount / 100,
            currency: b.currency,
          })),
          pending: balance.pending.map(b => ({
            amount: b.amount / 100,
            currency: b.currency,
          })),
        };
        
        const upcomingPayouts = payouts.data
          .filter(p => p.status === 'pending' || p.status === 'in_transit')
          .map(p => ({
            id: p.id,
            amount: p.amount / 100,
            currency: p.currency,
            arrival_date: new Date(p.arrival_date * 1000).toISOString(),
            status: p.status,
          }));

        return {
          balance: balanceData,
          upcoming_payouts: upcomingPayouts,
        };
      }

      // Normal Tenant → Must have Stripe Connect Account
      if (!tenant || !tenant.stripe_connected_account_id) {
        return null; // No Stripe account - not an error
      }

      const [balance, upcomingPayouts] = await Promise.all([
        stripeConnectService.getAccountBalance(tenant.stripe_connected_account_id),
        stripeConnectService.getUpcomingPayouts(tenant.stripe_connected_account_id),
      ]);

      return {
        balance,
        upcoming_payouts: upcomingPayouts,
      };
    } catch (error: any) {
      // Return null instead of throwing - balance is optional
      logger.debug('Could not get balance data', { 
        error: error.message,
        errorName: error.name,
        errorCode: error.code,
        stack: error.stack,
        tenantId 
      });
      return null;
    }
  }

  /**
   * GET /api/v1/stats/invoices
   * Get invoice statistics for funnel diagram
   */
  async getInvoiceStats(req: Request, res: Response): Promise<void> {
    try {
      const params = this.parseQueryParams(req);

      // Apply tenant filter for non-platform admins
      const user = (req as any).user;
      if (user && !user.is_platform_admin && user.tenant_id) {
        params.tenant_id = user.tenant_id;
      }

      const stats = await statsService.getInvoiceStats(params);

      res.status(200).json({
        success: true,
        data: stats,
      });
    } catch (error: any) {
      logger.error('Error getting invoice stats', {
        error: error.message,
        stack: error.stack,
      });
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to get invoice statistics',
          code: 'INTERNAL_ERROR',
        },
      });
    }
  }

  /**
   * Parse query parameters from request
   * Simple: from_date, to_date, group_by, channels
   * Security: Validates and sanitizes input
   */
  private parseQueryParams(req: Request): StatsQueryParams {
    const { from_date, to_date, group_by, channels } = req.query;

    // Validate group_by to prevent injection
    const validGroupBy = ['day', 'week', 'month'];
    const groupBy = group_by as string;
    const sanitizedGroupBy = validGroupBy.includes(groupBy) 
      ? (groupBy as 'day' | 'week' | 'month')
      : 'day';

    // Validate date format (ISO 8601)
    let sanitizedFromDate: string | undefined;
    let sanitizedToDate: string | undefined;
    
    if (from_date) {
      const date = new Date(from_date as string);
      if (!isNaN(date.getTime())) {
        sanitizedFromDate = date.toISOString();
      }
    }
    
    if (to_date) {
      const date = new Date(to_date as string);
      if (!isNaN(date.getTime())) {
        sanitizedToDate = date.toISOString();
      }
    }

    return {
      from_date: sanitizedFromDate,
      to_date: sanitizedToDate,
      group_by: sanitizedGroupBy,
      channels: this.parseArrayParam(channels),
    };
  }

  /**
   * Parse array parameter (can be string or string[])
   */
  private parseArrayParam(param: any): string[] | undefined {
    if (!param) return undefined;
    if (Array.isArray(param)) return param as string[];
    if (typeof param === 'string') return param.split(',').map((s) => s.trim());
    return undefined;
  }
}

export const statsController = new StatsController();
