/**
 * Me Controller
 * Self-service endpoints for external services (accounts.mojo)
 *
 * These endpoints allow users to access their own billing data
 * through the accounts.mojo customer portal.
 */

import { Request, Response } from 'express';
import { z } from 'zod';
import Stripe from 'stripe';
import { logger } from '../../../infrastructure/logging/logger';
import { ConfigService } from '../../../infrastructure/config';
import { db } from '../../../infrastructure/database/connection';
import { APP_RESOURCE_TO_NAV_ENTITLEMENT } from '../../../domains/product/models';
import { tenantService } from '../../../domains/tenant/services/tenant.service';
import { stripeConnectService } from '../../../domains/tenant/services/stripe-connect.service';
import { TenantStatus } from '../../../domains/tenant/models';

// Validation schemas
const userQuerySchema = z.object({
  userId: z.string().min(1),
  tenantId: z.string().min(1),
});

// Schema for app-entitlements where tenantId is optional (Platform Admins)
// const appEntitlementsQuerySchema = z.object({
//   userId: z.string().min(1),
//   tenantId: z.string().min(1).optional(),
// }); // Unused

const billingPortalSchema = z.object({
  userId: z.string().min(1),
  tenantId: z.string().min(1),
  returnUrl: z.string().url(),
});

// Response types matching accounts.mojo expectations
interface Subscription {
  id: string;
  status: 'active' | 'canceled' | 'past_due' | 'unpaid' | 'trialing' | 'incomplete' | 'none';
  planId: string | null;
  planName: string | null;
  currentPeriodStart: Date | null;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
}

interface Invoice {
  id: string;
  number: string | null;
  status: 'draft' | 'issued' | 'paid' | 'void' | 'cancelled';
  amount: number;
  currency: string;
  createdAt: Date;
  pdfUrl: string | null;
}

// interface Entitlement { // Unused
//   id: string;
//   type: string;
//   resourceId: string;
//   resourceName: string | null;
//   expiresAt: Date | null;
//   metadata: Record<string, any> | null;
// }

interface AppEntitlementsResponse {
  entitlements: string[];
  isPlatformAdmin: boolean;
}

export class MeController {
  private stripe: Stripe | null = null;

  private getStripe(): Stripe | null {
    if (!this.stripe) {
      const apiKey = ConfigService.getStripeApiKey();
      if (apiKey) {
        this.stripe = new Stripe(apiKey, { apiVersion: '2025-02-24.acacia' });
      }
    }
    return this.stripe;
  }

  /**
   * GET /api/v1/me/subscription
   * Get current subscription for a user
   */
  async getSubscription(req: Request, res: Response): Promise<void> {
    try {
      const validation = userQuerySchema.safeParse(req.query);
      if (!validation.success) {
        res.status(400).json({
          success: false,
          error: {
            message: 'userId and tenantId are required',
            code: 'VALIDATION_ERROR',
            details: validation.error.errors,
          },
        });
        return;
      }

      const { userId, tenantId } = validation.data;

      // Find the most recent subscription order for this user
      const subscriptionOrder = await db('orders')
        .where({
          tenant_id: tenantId,
          user_id: userId,
          order_type: 'subscription',
        })
        .whereNotNull('stripe_subscription_id')
        .orderBy('created_at', 'desc')
        .first();

      if (!subscriptionOrder || !subscriptionOrder.stripe_subscription_id) {
        // No subscription found
        const noSubscription: Subscription = {
          id: '',
          status: 'none',
          planId: null,
          planName: null,
          currentPeriodStart: null,
          currentPeriodEnd: null,
          cancelAtPeriodEnd: false,
        };
        res.status(200).json(noSubscription);
        return;
      }

      // Get subscription details from Stripe if available
      const stripe = this.getStripe();
      if (stripe && subscriptionOrder.stripe_subscription_id) {
        try {
          const stripeSubscription = await stripe.subscriptions.retrieve(
            subscriptionOrder.stripe_subscription_id
          );

          // Get plan name from first item
          let planName = null;
          const firstItem = stripeSubscription.items?.data?.[0];
          if (firstItem?.price?.product) {
            const productId = firstItem.price.product as string;
            const product = await stripe.products.retrieve(productId);
            planName = product.name;
          }

          // current_period_start/end are on the subscription, not the subscription item
          const currentPeriodStart = stripeSubscription.current_period_start 
            ? new Date(stripeSubscription.current_period_start * 1000)
            : new Date();
          const currentPeriodEnd = stripeSubscription.current_period_end 
            ? new Date(stripeSubscription.current_period_end * 1000)
            : new Date();

          const subscription: Subscription = {
            id: stripeSubscription.id,
            status: stripeSubscription.status as Subscription['status'],
            planId: firstItem?.price?.id || null,
            planName,
            currentPeriodStart,
            currentPeriodEnd,
            cancelAtPeriodEnd: stripeSubscription.cancel_at_period_end,
          };

          res.status(200).json(subscription);
          return;
        } catch (stripeError: any) {
          logger.warn('Failed to fetch subscription from Stripe', {
            subscriptionId: subscriptionOrder.stripe_subscription_id,
            error: stripeError.message,
          });
        }
      }

      // Fallback to local data
      const subscription: Subscription = {
        id: subscriptionOrder.stripe_subscription_id || subscriptionOrder.id,
        status: subscriptionOrder.status === 'completed' ? 'active' : 'canceled',
        planId: null,
        planName: null,
        currentPeriodStart: subscriptionOrder.subscription_period_start,
        currentPeriodEnd: subscriptionOrder.subscription_period_end,
        cancelAtPeriodEnd: false,
      };

      res.status(200).json(subscription);
    } catch (error: any) {
      logger.error('Error getting subscription', {
        error: error.message,
        stack: error.stack,
        userId: req.query.userId,
        tenantId: req.query.tenantId,
      });
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to get subscription',
          code: 'INTERNAL_ERROR',
        },
      });
    }
  }

  /**
   * GET /api/v1/me/invoices
   * Get invoices for a user
   */
  async getInvoices(req: Request, res: Response): Promise<void> {
    try {
      const validation = userQuerySchema.safeParse(req.query);
      if (!validation.success) {
        res.status(400).json({
          success: false,
          error: {
            message: 'userId and tenantId are required',
            code: 'VALIDATION_ERROR',
            details: validation.error.errors,
          },
        });
        return;
      }

      const { userId, tenantId } = validation.data;

      // Find orders for this user
      const orders = await db('orders')
        .where({
          tenant_id: tenantId,
          user_id: userId,
        })
        .select('id');

      const orderIds = orders.map((o: any) => o.id);

      if (orderIds.length === 0) {
        res.status(200).json([]);
        return;
      }

      // Get invoices for these orders
      const invoices = await db('invoices')
        .whereIn('order_id', orderIds)
        .whereIn('status', ['issued', 'paid'])
        .orderBy('created_at', 'desc')
        .limit(50);

      const result: Invoice[] = invoices.map((inv: any) => ({
        id: inv.id,
        number: inv.invoice_number,
        status: inv.status,
        amount: inv.grand_total,
        currency: inv.currency || 'EUR',
        createdAt: inv.created_at,
        pdfUrl: inv.pdf_path ? `/api/v1/invoices/${inv.id}/pdf` : null,
      }));

      res.status(200).json(result);
    } catch (error: any) {
      logger.error('Error getting invoices', {
        error: error.message,
        stack: error.stack,
        userId: req.query.userId,
        tenantId: req.query.tenantId,
      });
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to get invoices',
          code: 'INTERNAL_ERROR',
        },
      });
    }
  }

  /**
   * GET /api/v1/me/entitlements
   * Get entitlements for a user
   *
   * @deprecated This endpoint has been moved to admin.mojo
   * Please use admin.mojo/api/v1/entitlement-registry instead
   */
  async getEntitlements(_req: Request, res: Response): Promise<void> {
    res.status(410).json({
      success: false,
      error: {
        message:
          'This endpoint has been deprecated. Entitlement management is now handled by admin.mojo',
        code: 'DEPRECATED',
        migration: {
          newEndpoint: 'admin.mojo/api/v1/entitlement-registry',
          documentation: 'See admin.mojo README for details',
        },
      },
    });
  }

  /**
   * GET /api/v1/me/app-entitlements
   * Get app access entitlements for a user
   * Returns which MOJO platform apps the user has access to
   *
   * Note: tenantId is optional. If not provided and user is authenticated
   * via Clerk, we check if they're a platform admin and return all entitlements.
   * userId can be provided as query param or extracted from auth context.
   */
  async getAppEntitlements(req: Request, res: Response): Promise<void> {
    try {
      // Check authentication (from auth middleware)
      const authType = (req as any).authType;
      const user = (req as any).user;
      const isPlatformAdmin = (req as any).isPlatformAdmin || false;

      // Get userId from query params or auth context
      let userId = req.query.userId as string | undefined;
      if (!userId && user) {
        userId = user.id;
      }

      // Validate userId is present
      if (!userId) {
        res.status(400).json({
          success: false,
          error: {
            message: 'userId is required. Provide it as query parameter or authenticate via JWT.',
            code: 'VALIDATION_ERROR',
          },
        });
        return;
      }

      const tenantId = req.query.tenantId as string | undefined;

      // If platform admin and no tenantId, return all app entitlements
      if (isPlatformAdmin && !tenantId) {
        const allEntitlements = Object.values(APP_RESOURCE_TO_NAV_ENTITLEMENT);
        const response: AppEntitlementsResponse = {
          entitlements: allEntitlements,
          isPlatformAdmin: true,
        };
        res.status(200).json(response);
        return;
      }

      // If no tenantId provided, return empty
      if (!tenantId) {
        const response: AppEntitlementsResponse = {
          entitlements: [],
          isPlatformAdmin: false,
        };
        res.status(200).json(response);
        return;
      }

      // Check if user is platform admin (via API key)
      // Note: This query might fail if api_keys doesn't have metadata column
      let isApiKeyPlatformAdmin = false;
      try {
        const apiKey = await db('api_keys')
          .where({ tenant_id: tenantId })
          .where('name', 'LIKE', `%${userId}%`) // Fallback if no metadata
          .first();
        isApiKeyPlatformAdmin = apiKey?.is_platform_admin === true;
      } catch (dbError) {
        logger.debug('Platform admin check via API key failed', {
          authType,
          error: dbError,
        });
      }
      
      const finalIsPlatformAdmin = isPlatformAdmin || isApiKeyPlatformAdmin;

      // If platform admin, return all app entitlements
      if (finalIsPlatformAdmin) {
        const allEntitlements = Object.values(APP_RESOURCE_TO_NAV_ENTITLEMENT);
        const response: AppEntitlementsResponse = {
          entitlements: allEntitlements,
          isPlatformAdmin: true,
        };
        res.status(200).json(response);
        return;
      }

      // Note: App entitlements are now managed by admin.mojo
      // For now, return empty array for non-platform admins
      // In the future, this should call admin.mojo API to get actual entitlements
      const response: AppEntitlementsResponse = {
        entitlements: [],
        isPlatformAdmin: false,
      };

      res.status(200).json(response);
    } catch (error: any) {
      logger.error('Error getting app entitlements', {
        error: error.message,
        stack: error.stack,
        userId: req.query.userId,
        tenantId: req.query.tenantId,
      });
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to get app entitlements',
          code: 'INTERNAL_ERROR',
        },
      });
    }
  }

  /**
   * POST /api/v1/me/billing-portal-session
   * Create a Stripe Billing Portal session
   */
  async createBillingPortalSession(req: Request, res: Response): Promise<void> {
    try {
      const validation = billingPortalSchema.safeParse(req.body);
      if (!validation.success) {
        res.status(400).json({
          success: false,
          error: {
            message: 'userId, tenantId, and returnUrl are required',
            code: 'VALIDATION_ERROR',
            details: validation.error.errors,
          },
        });
        return;
      }

      const { userId, tenantId, returnUrl } = validation.data;

      const stripe = this.getStripe();
      if (!stripe) {
        res.status(503).json({
          success: false,
          error: {
            message: 'Stripe is not configured',
            code: 'SERVICE_UNAVAILABLE',
          },
        });
        return;
      }

      // Find the customer in Stripe
      // First, check if we have a Stripe customer ID stored
      const customer = await db('customers')
        .where({
          tenant_id: tenantId,
          user_id: userId,
        })
        .first();

      let stripeCustomerId: string | null = customer?.stripe_customer_id || null;

      // If no stored customer ID, try to find by metadata using search
      if (!stripeCustomerId) {
        const customers = await stripe.customers.search({
          query: `metadata['user_id']:'${userId}' AND metadata['tenant_id']:'${tenantId}'`,
          limit: 1,
        });

        if (customers.data.length > 0) {
          stripeCustomerId = customers.data[0].id;
        }
      }

      if (!stripeCustomerId) {
        res.status(404).json({
          success: false,
          error: {
            message: 'No Stripe customer found for this user',
            code: 'CUSTOMER_NOT_FOUND',
          },
        });
        return;
      }

      // Create billing portal session
      const session = await stripe.billingPortal.sessions.create({
        customer: stripeCustomerId,
        return_url: returnUrl,
      });

      res.status(200).json({
        url: session.url,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // 24 hours
      });
    } catch (error: any) {
      logger.error('Error creating billing portal session', {
        error: error.message,
        stack: error.stack,
        userId: req.body.userId,
        tenantId: req.body.tenantId,
      });
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to create billing portal session',
          code: 'INTERNAL_ERROR',
        },
      });
    }
  }

  /**
   * GET /api/v1/me/payments-status
   * Get Stripe Connect status for a user/tenant
   * Used by accounts.mojo to show payment setup status
   */
  async getPaymentsStatus(req: Request, res: Response): Promise<void> {
    try {
      // Get user from auth context
      const user = (req as any).user;
      const activeTenant = (req as any).activeTenant;
      const userId = (req.query.userId as string) || user?.id;
      const tenantId = req.query.tenantId as string | undefined;

      if (!userId) {
        res.status(400).json({
          success: false,
          error: {
            message: 'userId is required. Provide it as query parameter or authenticate via JWT.',
            code: 'VALIDATION_ERROR',
          },
        });
        return;
      }

      // Find tenant by provided tenantId or active tenant
      let tenant = null;
      
      if (tenantId) {
        tenant = await tenantService.getTenantById(tenantId);
      } else if (activeTenant) {
        tenant = await tenantService.getTenantById(activeTenant.id);
      }

      // If no tenant found, return "not set up" status
      if (!tenant) {
        res.status(200).json({
          hasStripeConnect: false,
          onboardingStatus: 'pending' as const,
          canReceivePayments: false,
          setupUrl: `${req.protocol}://${req.get('host')}/tenants/onboard`,
        });
        return;
      }

      // Check if Stripe Connect is set up
      const hasStripeConnect = !!tenant.stripe_connected_account_id;
      let onboardingStatus: 'pending' | 'onboarding' | 'active' | 'restricted' = 'pending';
      let canReceivePayments = false;

      if (hasStripeConnect) {
        try {
          const accountStatus = await stripeConnectService.getAccountStatus(
            tenant.stripe_connected_account_id!
          );
          
          canReceivePayments = accountStatus.charges_enabled && accountStatus.payouts_enabled;
          
          if (tenant.status === TenantStatus.ACTIVE && canReceivePayments) {
            onboardingStatus = 'active';
          } else if (tenant.status === TenantStatus.RESTRICTED) {
            onboardingStatus = 'restricted';
          } else if (tenant.status === TenantStatus.ONBOARDING || !canReceivePayments) {
            onboardingStatus = 'onboarding';
          }
        } catch (error: any) {
          logger.warn('Failed to get Stripe account status', {
            tenantId: tenant.id,
            error: error.message,
          });
          onboardingStatus = 'onboarding';
        }
      }

      res.status(200).json({
        hasStripeConnect,
        onboardingStatus,
        canReceivePayments,
        setupUrl: hasStripeConnect 
          ? `${req.protocol}://${req.get('host')}/tenants/${tenant.id}/onboard`
          : `${req.protocol}://${req.get('host')}/tenants/onboard`,
        stripeAccountId: tenant.stripe_connected_account_id || undefined,
        tenantId: tenant.id,
      });
    } catch (error: any) {
      logger.error('Error getting payments status', {
        error: error.message,
        stack: error.stack,
        userId: req.query.userId,
        tenantId: req.query.tenantId,
      });
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to get payments status',
          code: 'INTERNAL_ERROR',
        },
      });
    }
  }

  /**
   * GET /api/v1/me/revenue-summary
   * Get revenue summary for a tenant
   * Used by accounts.mojo to show revenue overview
   */
  async getRevenueSummary(req: Request, res: Response): Promise<void> {
    try {
      const validation = userQuerySchema.safeParse(req.query);
      if (!validation.success) {
        res.status(400).json({
          success: false,
          error: {
            message: 'userId and tenantId are required',
            code: 'VALIDATION_ERROR',
            details: validation.error.errors,
          },
        });
        return;
      }

      const { tenantId } = validation.data;

      // Verify tenant exists
      const tenant = await tenantService.getTenantById(tenantId);
      if (!tenant) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Tenant not found',
            code: 'NOT_FOUND',
          },
        });
        return;
      }

      // Get total revenue from orders
      const revenueResult = await db('orders')
        .where({ tenant_id: tenantId })
        .whereIn('status', ['paid', 'completed'])
        .select(
          db.raw('COALESCE(SUM(grand_total::numeric), 0) as total_revenue'),
          db.raw('COUNT(*)::int as total_payments'),
          db.raw('MAX(created_at) as last_payment_date')
        )
        .first();

      // Get total platform fees paid
      const feesResult = await db('payments')
        .where({ tenant_id: tenantId })
        .whereIn('status', ['completed', 'succeeded'])
        .select(db.raw('COALESCE(SUM(platform_fee_amount), 0) as total_platform_fees'))
        .first();

      // Get monthly revenue for last 12 months
      const monthlyRevenue = await db('orders')
        .where({ tenant_id: tenantId })
        .whereIn('status', ['paid', 'completed'])
        .where('created_at', '>=', db.raw("NOW() - INTERVAL '12 months'"))
        .select(
          db.raw("DATE_TRUNC('month', created_at)::date as month"),
          db.raw('COALESCE(SUM(grand_total::numeric), 0) as revenue')
        )
        .groupBy(db.raw("DATE_TRUNC('month', created_at)"))
        .orderBy('month', 'asc');

      // Format monthly revenue as array (12 months, fill missing with 0)
      const monthlyRevenueArray: number[] = [];
      const now = new Date();
      for (let i = 11; i >= 0; i--) {
        const monthDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const monthStr = monthDate.toISOString().split('T')[0];
        const monthData = monthlyRevenue.find((m: any) => 
          m.month.toISOString().split('T')[0].startsWith(monthStr.substring(0, 7))
        );
        monthlyRevenueArray.push(monthData ? parseFloat(monthData.revenue) : 0);
      }

      res.status(200).json({
        totalRevenue: Math.round(parseFloat(revenueResult?.total_revenue || '0') * 100) / 100,
        totalPayments: revenueResult?.total_payments || 0,
        platformFeesPaid: Math.round(parseFloat(feesResult?.total_platform_fees || '0') * 100) / 100,
        lastPaymentDate: revenueResult?.last_payment_date || null,
        monthlyRevenue: monthlyRevenueArray,
      });
    } catch (error: any) {
      logger.error('Error getting revenue summary', {
        error: error.message,
        stack: error.stack,
        userId: req.query.userId,
        tenantId: req.query.tenantId,
      });
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to get revenue summary',
          code: 'INTERNAL_ERROR',
        },
      });
    }
  }
}

export const meController = new MeController();
