/**
 * Tenants Controller
 * Handles HTTP requests for tenant management
 */

import { Request, Response } from 'express';
import { tenantService } from '../../../domains/tenant/services';
import { stripeConnectService } from '../../../domains/tenant/services/stripe-connect.service';
import { tenantChannelConfigService } from '../../../domains/tenant/services/tenant-channel-config.service';
import { woocommerceSyncService } from '../../../domains/woocommerce/services/woocommerce-sync.service';
import { demoDataService } from '../../../domains/tenant/services/demo-data.service';
import { CreateTenantInput, UpdateTenantInput, Tenant } from '../../../domains/tenant/models';
import { logger } from '../../../infrastructure/logging/logger';
import { AppError } from '../../../infrastructure/errors';

/**
 * Create a new tenant
 * POST /api/v1/tenants
 */
export async function createTenant(req: Request, res: Response): Promise<void> {
  try {
    const input: CreateTenantInput = {
      name: req.body.name,
      platform_fee_percent: req.body.platform_fee_percent,
      metadata: req.body.metadata,
    };

    const tenant = await tenantService.createTenant(
      input,
      req.headers['x-request-id'] as string,
      (req as any).apiKeyInfo?.name || 'api'
    );

    res.status(201).json({
      success: true,
      data: tenant,
    });
  } catch (error: any) {
    if (error instanceof AppError) {
      res.status(error.statusCode).json({
        success: false,
        error: error.toJSON(),
      });
      return;
    }

    logger.error('Error creating tenant', { error: error.message });
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to create tenant',
      },
    });
  }
}

/**
 * Get tenant by ID
 * GET /api/v1/tenants/:id
 */
export async function getTenant(req: Request, res: Response): Promise<void> {
  try {
    const id = req.params.id;
    let tenant: Tenant | null = null;

    // Check if it's a Clerk organization ID (starts with "org_")
    if (id.startsWith('org_')) {
      tenant = await tenantService.getTenantByClerkOrgId(id);
      
      // If tenant doesn't exist, try to use activeTenant from middleware or auto-create
      if (!tenant) {
        const activeTenant = (req as any).activeTenant;
        const user = (req as any).user;
        
        // If activeTenant matches the requested Clerk org ID, try to auto-create
        if (activeTenant && activeTenant.clerkOrgId === id) {
          // Validate required fields before creating tenant
          if (!activeTenant.name) {
            logger.error('Cannot auto-create tenant: activeTenant.name is missing', {
              clerkOrgId: id,
              activeTenant,
            });
            res.status(400).json({
              success: false,
              error: {
                code: 'VALIDATION_ERROR',
                message: 'Tenant name is required but missing from active tenant',
              },
            });
            return;
          }
          
          logger.info('Auto-creating tenant from Clerk organization in getTenant', {
            clerkOrgId: id,
            tenantName: activeTenant.name,
            userId: user?.id,
          });
          
          try {
            tenant = await tenantService.createTenant(
              {
                name: activeTenant.name,
                slug: activeTenant.slug || `org-${id.substring(0, 8)}`,
                clerk_org_id: id,
                is_personal: activeTenant.isPersonal || false,
                platform_fee_percent: 3.9,
              } as any,
              req.headers['x-request-id'] as string,
              user?.id || 'system'
            );
          } catch (error: any) {
            // Race condition handling: another request may have created the tenant
            if (error.message?.includes('duplicate key') || error.message?.includes('unique constraint')) {
              logger.warn('Tenant creation failed due to duplicate key (race condition), retrying lookup', {
                error: error.message,
                clerkOrgId: id,
              });
              tenant = await tenantService.getTenantByClerkOrgId(id);
              if (!tenant) {
                throw error; // If still not found, throw error
              }
            } else {
              throw error; // Re-throw other errors
            }
          }
        }
      }
    } else {
      // KISS: Try as tenant ID (CUID from auth.mojo or UUID for backwards compatibility)
      tenant = await tenantService.getTenantById(id);
      
      // If tenant doesn't exist and we have activeTenant from auth.mojo, create it automatically
      if (!tenant) {
        const activeTenant = (req as any).activeTenant;
        const user = (req as any).user;
        
        // Only auto-create if the requested ID matches the activeTenant from auth.mojo
        if (activeTenant && activeTenant.id === id) {
          // KISS: Prüfe zuerst, ob bereits ein Tenant mit diesem clerk_org_id existiert
          if (activeTenant.clerkOrgId) {
            const existingByClerkOrgId = await tenantService.getTenantByClerkOrgId(activeTenant.clerkOrgId);
            if (existingByClerkOrgId) {
              logger.info('Using existing tenant with different ID (migration scenario)', {
                existingId: existingByClerkOrgId.id,
                requestedId: id,
                clerkOrgId: activeTenant.clerkOrgId,
              });
              tenant = existingByClerkOrgId;
            }
          }
          
          // Prüfe auch nach Slug, falls noch kein Tenant gefunden wurde
          if (!tenant && activeTenant.slug) {
            const existingTenantBySlug = await tenantService.getTenantBySlug(activeTenant.slug);
            if (existingTenantBySlug) {
              logger.info('Using existing tenant with different ID (migration scenario)', {
                existingId: existingTenantBySlug.id,
                requestedId: id,
                slug: activeTenant.slug,
              });
              tenant = existingTenantBySlug;
            }
          }
          
          // Nur erstellen, wenn noch kein Tenant gefunden wurde
          if (!tenant) {
            logger.info('Auto-creating tenant from auth.mojo in getTenant', {
              tenantId: id,
              tenantName: activeTenant.name,
              userId: user?.id,
            });
            
            try {
              tenant = await tenantService.createTenant(
                {
                  name: activeTenant.name,
                  slug: activeTenant.slug || `tenant-${id.substring(0, 8)}`,
                  clerk_org_id: activeTenant.clerkOrgId,
                  is_personal: activeTenant.isPersonal || false,
                  platform_fee_percent: 3.9,
                  id: id, // KISS: Use CUID from auth.mojo directly
                } as any,
                req.headers['x-request-id'] as string,
                user?.id || 'system'
              );
            } catch (error: any) {
              // KISS: Wenn Fehler wegen Duplicate Key, versuche den bestehenden Tenant zu finden
              if (error.message?.includes('duplicate key')) {
                logger.warn('Tenant creation failed due to duplicate key, trying to find existing tenant', {
                  error: error.message,
                  clerkOrgId: activeTenant.clerkOrgId,
                  slug: activeTenant.slug,
                });
                
                // Versuche zuerst nach clerk_org_id
                if (activeTenant.clerkOrgId) {
                  const existingByClerkOrgId = await tenantService.getTenantByClerkOrgId(activeTenant.clerkOrgId);
                  if (existingByClerkOrgId) {
                    tenant = existingByClerkOrgId;
                  }
                }
                
                // Falls immer noch nicht gefunden, versuche nach Slug
                if (!tenant && activeTenant.slug) {
                  const existingBySlug = await tenantService.getTenantBySlug(activeTenant.slug);
                  if (existingBySlug) {
                    tenant = existingBySlug;
                  }
                }
                
                // Wenn immer noch nicht gefunden, werfe Fehler
                if (!tenant) {
                  throw error;
                }
              } else {
                throw error; // Re-throw other errors
              }
            }
          }
        }
      }
    }

    if (!tenant) {
      res.status(404).json({
        success: false,
        error: {
          code: 'TENANT_NOT_FOUND',
          message: 'Tenant not found',
        },
      });
      return;
    }

    // If tenant has a Stripe account, fetch the onboarding status
    let stripe_onboarding_status = null;
    if (tenant.stripe_connected_account_id) {
      try {
        stripe_onboarding_status = await stripeConnectService.getAccountStatus(
          tenant.stripe_connected_account_id
        );
      } catch (error: any) {
        logger.warn('Failed to fetch Stripe account status', {
          tenantId: tenant.id,
          stripeAccountId: tenant.stripe_connected_account_id,
          error: error.message,
        });
        // Return null status if Stripe account check fails
        stripe_onboarding_status = null;
      }
    }

    res.status(200).json({
      success: true,
      data: {
        ...tenant,
        stripe_onboarding_status,
      },
    });
  } catch (error: any) {
    const tenantId = req.params.id;
    logger.error('Error getting tenant', {
      error: error.message,
      errorName: error.name,
      errorCode: error.code,
      stack: error.stack,
      tenantId: tenantId,
      user: (req as any).user ? { id: (req as any).user.id, tenant_id: (req as any).user.tenant_id } : null,
    });
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: process.env.NODE_ENV === 'development' ? `Failed to get tenant: ${error.message}` : 'Failed to get tenant',
      },
    });
  }
}

/**
 * Get all tenants
 * GET /api/v1/tenants
 */
export async function getAllTenants(req: Request, res: Response): Promise<void> {
  try {
    const page = Math.max(parseInt(req.query.page as string, 10) || 1, 1);
    const limit = Math.min(parseInt(req.query.limit as string, 10) || 50, 1000);
    const search = (req.query.search as string) || undefined;
    const status = (req.query.status as string) || undefined;

    const { tenants, total } = await tenantService.queryTenants({
      page,
      limit,
      search,
      status,
    });

    res.status(200).json({
      success: true,
      data: tenants,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        count: tenants.length,
      },
    });
  } catch (error: any) {
    logger.error('Error getting tenants', { error: error.message });
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to get tenants',
      },
    });
  }
}

/**
 * Update tenant
 * PUT /api/v1/tenants/:id
 */
export async function updateTenant(req: Request, res: Response): Promise<void> {
  try {
    const input: UpdateTenantInput = {
      name: req.body.name,
      platform_fee_percent: req.body.platform_fee_percent,
      status: req.body.status,
      metadata: req.body.metadata,
    };

    const tenant = await tenantService.updateTenant(
      req.params.id,
      input,
      req.headers['x-request-id'] as string,
      (req as any).apiKeyInfo?.name || 'api'
    );

    res.status(200).json({
      success: true,
      data: tenant,
    });
  } catch (error: any) {
    if (error instanceof AppError) {
      res.status(error.statusCode).json({
        success: false,
        error: error.toJSON(),
      });
      return;
    }

    logger.error('Error updating tenant', { error: error.message });
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to update tenant',
      },
    });
  }
}

/**
 * Create onboarding link for tenant
 * POST /api/v1/tenants/:id/onboard
 * 
 * Supports CUID (auth.mojo), UUID (backwards compatibility), and Clerk org IDs (org_...)
 * If a Clerk org ID is provided and no tenant exists, one will be created automatically.
 */
export async function createOnboardingLink(req: Request, res: Response): Promise<void> {
  try {
    const idParam = req.params.id;
    let tenant: Tenant | null = null;

    // Check if this is a Clerk org ID
    if (idParam.startsWith('org_')) {
      // Try to find existing tenant by Clerk org ID
      tenant = await tenantService.getTenantByClerkOrgId(idParam);
      
      // If not found, create a new tenant for this Clerk org
      if (!tenant) {
        logger.info('Creating new tenant for Clerk org', { clerkOrgId: idParam });
        
        // Get org name from auth.mojo (via request context), clerkUser, or use default
        const user = (req as any).user;
        const activeTenant = (req as any).activeTenant;
        const clerkUser = (req as any).clerkUser;
        
        // Try to get org name from various sources
        let orgName = activeTenant?.name;
        if (!orgName && clerkUser?.organizationMemberships?.[0]?.organization?.name) {
          orgName = clerkUser.organizationMemberships[0].organization.name;
        }
        if (!orgName && clerkUser?.orgName) {
          orgName = clerkUser.orgName;
        }
        if (!orgName) {
          orgName = `Organization ${idParam.slice(-8)}`;
        }
        
        try {
          tenant = await tenantService.createTenant(
            {
              name: orgName,
              clerk_org_id: idParam,
              is_personal: false,
            },
            req.headers['x-request-id'] as string,
            clerkUser?.clerk_user_id || user?.id || 'clerk_onboarding'
          );
          logger.info('Tenant auto-created successfully', { tenantId: tenant.id, clerkOrgId: idParam });
        } catch (createError: any) {
          logger.error('Failed to auto-create tenant', {
            clerkOrgId: idParam,
            error: createError.message,
            stack: createError.stack,
          });
          // Don't fail the request - try to continue with lookup
        }
      }
    } else {
      // KISS: Direct lookup - supports CUID (auth.mojo) or UUID (backwards compatibility)
      tenant = await tenantService.getTenantById(idParam);
    }

    if (!tenant) {
      res.status(404).json({
        success: false,
        error: {
          code: 'TENANT_NOT_FOUND',
          message: 'Tenant not found',
        },
      });
      return;
    }

    const returnUrl =
      req.body.return_url ||
      `${req.protocol}://${req.get('host')}/tenants/${tenant.id}/onboard/return`;
    const refreshUrl =
      req.body.refresh_url ||
      `${req.protocol}://${req.get('host')}/tenants/${tenant.id}/onboard/refresh`;

    // Extract prefill data from request body (from onboarding flow)
    const prefillData = {
      firstName: req.body.first_name || req.body.firstName,
      lastName: req.body.last_name || req.body.lastName,
      email: req.body.email,
      businessName: req.body.business_name || req.body.businessName || tenant.name,
    };

    // Ensure Stripe account exists with prefilled data
    await stripeConnectService.createExpressAccount(tenant.id, prefillData);

    // Create account link
    const onboardingUrl = await stripeConnectService.createAccountLink(
      tenant.id,
      returnUrl,
      refreshUrl
    );

    res.status(200).json({
      success: true,
      data: {
        onboarding_url: onboardingUrl,
        return_url: returnUrl,
        refresh_url: refreshUrl,
        tenant_id: tenant.id,
      },
    });
  } catch (error: any) {
    if (error instanceof AppError) {
      res.status(error.statusCode).json({
        success: false,
        error: error.toJSON(),
      });
      return;
    }

    logger.error('Error creating onboarding link', { error: error.message });
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to create onboarding link',
      },
    });
  }
}

/**
 * Get tenant balance and payout preview
 * GET /api/v1/tenants/:id/balance
 * 
 * Supports CUID (auth.mojo), UUID (backwards compatibility), and Clerk org IDs (org_...)
 * Returns SETUP_REQUIRED if Clerk org has no associated tenant yet.
 */
export async function getTenantBalance(req: Request, res: Response): Promise<void> {
  try {
    const idParam = req.params.id;
    
    let tenant: Tenant | null = null;
    
    // Check if this is Platform View (platform as ID or no tenant ID in header)
    const isPlatformAdmin = (req as any).isPlatformAdmin || false;
    const headerTenantId = (req.headers['x-tenant-id'] || req.headers['X-Tenant-Id']) as string | undefined;
    const isPlatformView = !headerTenantId || headerTenantId === 'platform' || idParam === 'platform';

    // Platform Admin in Platform View → Use Parent Account
    if (isPlatformAdmin && isPlatformView) {
      const { StripeAccountResolver } = await import('../../../domains/tenant/services/stripe-account-resolver.service');
      const config = StripeAccountResolver.getStripeAccountConfig(null, true, true);
      
      // Get Parent Account balance
      const balance = await config.stripeInstance.balance.retrieve();
      const payouts = await config.stripeInstance.payouts.list({ limit: 10 });
      
      // Transform to same format as Connect Account
      const balanceData = {
        available: balance.available.map(b => ({
          amount: b.amount / 100, // Convert from cents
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

      res.status(200).json({
        success: true,
        data: {
          balance: balanceData,
          upcoming_payouts: upcomingPayouts,
        },
      });
      return;
    }

    // Check if this is a Clerk org ID
    if (idParam.startsWith('org_')) {
      tenant = await tenantService.getTenantByClerkOrgId(idParam);
      
      // If no tenant exists for this Clerk org, return setup required
      if (!tenant) {
        res.status(404).json({
          success: false,
          error: {
            code: 'SETUP_REQUIRED',
            message: 'Organization setup required',
            clerkOrgId: idParam,
          },
        });
        return;
      }
    } else {
      // KISS: Middleware hat bereits Tenant erstellt oder resolved - verwende tenantId aus Middleware
      const middlewareTenantId = (req as any).tenantId;
      if (middlewareTenantId === idParam) {
        tenant = await tenantService.getTenantById(middlewareTenantId);
      }
      
      // Fallback: Direkter Lookup
      if (!tenant) {
        tenant = await tenantService.getTenantById(idParam);
      }
      
      // If tenant doesn't exist and we have activeTenant from auth.mojo, create it automatically
      if (!tenant) {
        const activeTenant = (req as any).activeTenant;
        const user = (req as any).user;
        
        // Only auto-create if the requested ID matches the activeTenant from auth.mojo
        if (activeTenant && activeTenant.id === idParam) {
          // KISS: Prüfe zuerst, ob bereits ein Tenant mit diesem clerk_org_id existiert
          if (activeTenant.clerkOrgId) {
            const existingByClerkOrgId = await tenantService.getTenantByClerkOrgId(activeTenant.clerkOrgId);
            if (existingByClerkOrgId) {
              logger.info('Using existing tenant with different ID (migration scenario)', {
                existingId: existingByClerkOrgId.id,
                requestedId: idParam,
                clerkOrgId: activeTenant.clerkOrgId,
              });
              tenant = existingByClerkOrgId;
            }
          }
          
          // Prüfe auch nach Slug, falls noch kein Tenant gefunden wurde
          if (!tenant && activeTenant.slug) {
            const existingTenantBySlug = await tenantService.getTenantBySlug(activeTenant.slug);
            if (existingTenantBySlug) {
              logger.info('Using existing tenant with different ID (migration scenario)', {
                existingId: existingTenantBySlug.id,
                requestedId: idParam,
                slug: activeTenant.slug,
              });
              tenant = existingTenantBySlug;
            }
          }
          
          // Nur erstellen, wenn noch kein Tenant gefunden wurde
          if (!tenant) {
            logger.info('Auto-creating tenant from auth.mojo in getTenantBalance', {
              tenantId: idParam,
              tenantName: activeTenant.name,
              userId: user?.id,
            });
            
            try {
              tenant = await tenantService.createTenant(
                {
                  name: activeTenant.name,
                  slug: activeTenant.slug || `tenant-${idParam.substring(0, 8)}`,
                  clerk_org_id: activeTenant.clerkOrgId,
                  is_personal: activeTenant.isPersonal || false,
                  platform_fee_percent: 3.9,
                  id: idParam, // KISS: Use CUID from auth.mojo directly
                } as any,
                req.headers['x-request-id'] as string,
                user?.id || 'system'
              );
            } catch (error: any) {
              // KISS: Wenn Fehler wegen Duplicate Key, versuche den bestehenden Tenant zu finden
              if (error.message?.includes('duplicate key')) {
                logger.warn('Tenant creation failed due to duplicate key, trying to find existing tenant', {
                  error: error.message,
                  clerkOrgId: activeTenant.clerkOrgId,
                  slug: activeTenant.slug,
                });
                
                // Versuche zuerst nach clerk_org_id
                if (activeTenant.clerkOrgId) {
                  const existingByClerkOrgId = await tenantService.getTenantByClerkOrgId(activeTenant.clerkOrgId);
                  if (existingByClerkOrgId) {
                    tenant = existingByClerkOrgId;
                  }
                }
                
                // Falls immer noch nicht gefunden, versuche nach Slug
                if (!tenant && activeTenant.slug) {
                  const existingBySlug = await tenantService.getTenantBySlug(activeTenant.slug);
                  if (existingBySlug) {
                    tenant = existingBySlug;
                  }
                }
                
                // Wenn immer noch nicht gefunden, werfe Fehler
                if (!tenant) {
                  throw error;
                }
              } else {
                throw error; // Re-throw other errors
              }
            }
          }
        }
      }
    }

    if (!tenant) {
      res.status(404).json({
        success: false,
        error: {
          code: 'TENANT_NOT_FOUND',
          message: 'Tenant not found',
        },
      });
      return;
    }

    // Normal Tenant → Must have Stripe Connect Account
    if (!tenant.stripe_connected_account_id) {
      // Return 404 (Not Found) instead of 400 (Bad Request) for better semantics
      // This indicates the resource (Stripe account) doesn't exist, not a validation error
      res.status(404).json({
        success: false,
        error: {
          code: 'NO_STRIPE_ACCOUNT',
          message: 'Tenant has no Stripe account connected',
        },
      });
      return;
    }

    const [balance, upcomingPayouts] = await Promise.all([
      stripeConnectService.getAccountBalance(tenant.stripe_connected_account_id),
      stripeConnectService.getUpcomingPayouts(tenant.stripe_connected_account_id),
    ]);

    res.status(200).json({
      success: true,
      data: {
        balance,
        upcoming_payouts: upcomingPayouts,
      },
    });
  } catch (error: any) {
    if (error instanceof AppError) {
      res.status(error.statusCode).json({
        success: false,
        error: error.toJSON(),
      });
      return;
    }

    logger.error('Error getting tenant balance', { error: error.message });
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to get tenant balance',
      },
    });
  }
}

/**
 * Get tenant onboarding status
 * GET /api/v1/tenants/:id/status
 * 
 * Supports CUID (auth.mojo), UUID (backwards compatibility), and Clerk org IDs (org_...)
 * Returns SETUP_REQUIRED if Clerk org has no associated tenant yet.
 */
export async function getTenantStatus(req: Request, res: Response): Promise<void> {
  const idParam = req.params.id;
  try {
    // KISS: Alle IDs sind jetzt CUIDs (konsistent mit auth.mojo)
    // Kein Mapping mehr nötig - idParam ist bereits die CUID von auth.mojo
    
    let tenant: Tenant | null = null;

    // Check if this is a Clerk org ID (fallback für externe Integrations)
    if (idParam.startsWith('org_')) {
      tenant = await tenantService.getTenantByClerkOrgId(idParam);
      
      // If no tenant exists for this Clerk org, try to auto-create if we have activeTenant
      if (!tenant) {
        const activeTenant = (req as any).activeTenant;
        const user = (req as any).user;
        
        // If activeTenant matches the requested Clerk org ID, try to auto-create
        if (activeTenant && activeTenant.clerkOrgId === idParam) {
          // Validate required fields before creating tenant
          if (!activeTenant.name) {
            logger.error('Cannot auto-create tenant: activeTenant.name is missing', {
              clerkOrgId: idParam,
              activeTenant,
            });
            res.status(200).json({
              success: true,
              data: {
                tenant: null,
                setup_required: true,
                clerk_org_id: idParam,
                onboarding_status: null,
                demo_data: null,
              },
            });
            return;
          }
          
          logger.info('Auto-creating tenant from Clerk organization in getTenantStatus', {
            clerkOrgId: idParam,
            tenantName: activeTenant.name,
            userId: user?.id,
          });
          
          try {
            tenant = await tenantService.createTenant(
              {
                name: activeTenant.name,
                slug: activeTenant.slug || `org-${idParam.substring(0, 8)}`,
                clerk_org_id: idParam,
                is_personal: activeTenant.isPersonal || false,
                platform_fee_percent: 3.9,
              } as any,
              req.headers['x-request-id'] as string,
              user?.id || 'system'
            );
          } catch (error: any) {
            // Race condition handling: another request may have created the tenant
            if (error.message?.includes('duplicate key') || error.message?.includes('unique constraint')) {
              logger.warn('Tenant creation failed due to duplicate key (race condition), retrying lookup', {
                error: error.message,
                clerkOrgId: idParam,
              });
              tenant = await tenantService.getTenantByClerkOrgId(idParam);
            }
            
            // If still no tenant, return setup required status
            if (!tenant) {
              logger.warn('Failed to auto-create tenant, returning setup_required status', {
                clerkOrgId: idParam,
                error: error.message,
              });
              res.status(200).json({
                success: true,
                data: {
                  tenant: null,
                  setup_required: true,
                  clerk_org_id: idParam,
                  onboarding_status: null,
                  demo_data: null,
                },
              });
              return;
            }
          }
        } else {
          // No activeTenant or doesn't match - return setup required status
          res.status(200).json({
            success: true,
            data: {
              tenant: null,
              setup_required: true,
              clerk_org_id: idParam,
              onboarding_status: null,
              demo_data: null,
            },
          });
          return;
        }
      }
    } else {
      // KISS: Direkter Lookup mit CUID (kein Mapping mehr nötig)
      tenant = await tenantService.getTenantById(idParam);
      
      // If tenant doesn't exist and we have activeTenant from auth.mojo, create it automatically
      if (!tenant) {
        const activeTenant = (req as any).activeTenant;
        const user = (req as any).user;
        
        // Nur erstellen, wenn activeTenant.id === idParam (sicherstellen, dass wir den richtigen Tenant erstellen)
        if (activeTenant && activeTenant.id === idParam) {
          logger.info('Auto-creating tenant from auth.mojo in getTenantStatus', {
            tenantId: idParam, // CUID von auth.mojo
            tenantName: activeTenant.name,
            userId: user?.id,
          });
          
          try {
            tenant = await tenantService.createTenant(
              {
                name: activeTenant.name,
                slug: activeTenant.slug || `tenant-${idParam.substring(0, 8)}`,
                clerk_org_id: activeTenant.clerkOrgId,
                is_personal: activeTenant.isPersonal || false,
                platform_fee_percent: 3.9,
                id: idParam, // KISS: CUID von auth.mojo direkt verwenden
              } as any,
              req.headers['x-request-id'] as string,
              user?.id || 'system'
            );
          } catch (error: any) {
            // KISS: Wenn Fehler wegen Duplicate Key, versuche nochmal zu finden (Race Condition)
            if (error.message?.includes('duplicate key') || error.message?.includes('unique constraint')) {
              logger.warn('Tenant creation failed due to duplicate key (race condition), retrying lookup', {
                error: error.message,
                tenantId: idParam,
              });
              tenant = await tenantService.getTenantById(idParam);
              if (!tenant) {
                throw error; // Wenn immer noch nicht gefunden, werfe Fehler
              }
            } else {
              throw error; // Re-throw other errors
            }
          }
        }
      }
    }

    if (!tenant) {
      res.status(404).json({
        success: false,
        error: {
          code: 'TENANT_NOT_FOUND',
          message: 'Tenant not found',
        },
      });
      return;
    }

    let onboardingStatus = null;
    if (tenant.stripe_connected_account_id) {
      try {
        onboardingStatus = await stripeConnectService.getAccountStatus(
          tenant.stripe_connected_account_id
        );
      } catch (error: any) {
        logger.warn('Failed to get Stripe account status', {
          tenantId: tenant.id,
          error: error.message,
        });
      }
    }

    // Get demo data status
    let demoDataStats = await tenantService.getDemoDataStats(tenant.id);
    
    // KISS: Wenn Tenant existiert aber keine Demo-Daten hat (z.B. nach Migration)
    // und Tenant ist Organisation ohne Stripe-Account → erstelle Demo-Daten automatisch
    if (!demoDataStats.hasDemoData && !tenant.is_personal && !tenant.stripe_connected_account_id) {
      try {
        logger.info('Auto-creating demo data for existing organization tenant without demo data', {
          tenantId: tenant.id,
          name: tenant.name,
        });
        await demoDataService.createDemoData(tenant.id);
        // Aktualisiere Demo-Daten-Stats nach Erstellung
        demoDataStats = await tenantService.getDemoDataStats(tenant.id);
      } catch (error: any) {
        logger.error('Failed to auto-create demo data for existing tenant', {
          tenantId: tenant.id,
          error: error.message,
        });
        // Weiter mit bestehenden Stats (kein Fehler werfen)
      }
    }

    res.status(200).json({
      success: true,
      data: {
        tenant: {
          id: tenant.id,
          name: tenant.name,
          status: tenant.status,
          platform_fee_percent: tenant.platform_fee_percent,
          stripe_connected_account_id: tenant.stripe_connected_account_id,
        },
        onboarding_status: onboardingStatus,
        demo_data: demoDataStats,
      },
    });
  } catch (error: any) {
    logger.error('Error getting tenant status', {
      error: error.message,
      errorName: error.name,
      errorCode: error.code,
      stack: error.stack,
      tenantId: idParam,
      userId: (req as any).user?.id,
      activeTenant: (req as any).activeTenant ? { id: (req as any).activeTenant.id, name: (req as any).activeTenant.name } : null,
    });
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: process.env.NODE_ENV === 'development' ? `Failed to get tenant status: ${error.message}` : 'Failed to get tenant status',
      },
    });
  }
}

/**
 * Get all channel configs for a tenant
 * GET /api/v1/tenants/:id/channels
 * KISS: Auto-creates tenant if it doesn't exist (similar to getTenantStatus)
 */
export async function getTenantChannelConfigs(req: Request, res: Response): Promise<void> {
  const idParam = req.params.id;
  try {
    let tenant: Tenant | null = null;

    // Check if this is a Clerk org ID
    if (idParam.startsWith('org_')) {
      tenant = await tenantService.getTenantByClerkOrgId(idParam);
      
      // If tenant doesn't exist, try to use activeTenant from middleware or auto-create
      if (!tenant) {
        const activeTenant = (req as any).activeTenant;
        const user = (req as any).user;
        
        // If activeTenant matches the requested Clerk org ID, try to auto-create
        if (activeTenant && activeTenant.clerkOrgId === idParam) {
          // Validate required fields before creating tenant
          if (!activeTenant.name) {
            logger.error('Cannot auto-create tenant: activeTenant.name is missing', {
              clerkOrgId: idParam,
              activeTenant,
            });
            res.status(400).json({
              success: false,
              error: {
                code: 'VALIDATION_ERROR',
                message: 'Tenant name is required but missing from active tenant',
              },
            });
            return;
          }
          
          logger.info('Auto-creating tenant from Clerk organization in getTenantChannelConfigs', {
            clerkOrgId: idParam,
            tenantName: activeTenant.name,
            userId: user?.id,
          });
          
          try {
            tenant = await tenantService.createTenant(
              {
                name: activeTenant.name,
                slug: activeTenant.slug || `org-${idParam.substring(0, 8)}`,
                clerk_org_id: idParam,
                is_personal: activeTenant.isPersonal || false,
                platform_fee_percent: 3.9,
              } as any,
              req.headers['x-request-id'] as string,
              user?.id || 'system'
            );
          } catch (error: any) {
            // Race condition handling: another request may have created the tenant
            if (error.message?.includes('duplicate key') || error.message?.includes('unique constraint')) {
              logger.warn('Tenant creation failed due to duplicate key (race condition), retrying lookup', {
                error: error.message,
                clerkOrgId: idParam,
              });
              tenant = await tenantService.getTenantByClerkOrgId(idParam);
              if (!tenant) {
                throw error; // If still not found, throw error
              }
            } else {
              throw error; // Re-throw other errors
            }
          }
        }
      }
    } else {
      // KISS: Try as tenant ID (CUID from auth.mojo or UUID for backwards compatibility)
      tenant = await tenantService.getTenantById(idParam);
      
      // If tenant doesn't exist and we have activeTenant from auth.mojo, create it automatically
      if (!tenant) {
        const activeTenant = (req as any).activeTenant;
        const user = (req as any).user;
        
        // Only auto-create if the requested ID matches the activeTenant from auth.mojo
        if (activeTenant && activeTenant.id === idParam) {
          // KISS: Prüfe zuerst, ob bereits ein Tenant mit diesem clerk_org_id existiert
          if (activeTenant.clerkOrgId) {
            const existingByClerkOrgId = await tenantService.getTenantByClerkOrgId(activeTenant.clerkOrgId);
            if (existingByClerkOrgId) {
              logger.info('Using existing tenant with different ID (migration scenario)', {
                existingId: existingByClerkOrgId.id,
                requestedId: idParam,
                clerkOrgId: activeTenant.clerkOrgId,
              });
              tenant = existingByClerkOrgId;
            }
          }
          
          // Prüfe auch nach Slug, falls noch kein Tenant gefunden wurde
          if (!tenant && activeTenant.slug) {
            const existingTenantBySlug = await tenantService.getTenantBySlug(activeTenant.slug);
            if (existingTenantBySlug) {
              logger.info('Using existing tenant with different ID (migration scenario)', {
                existingId: existingTenantBySlug.id,
                requestedId: idParam,
                slug: activeTenant.slug,
              });
              tenant = existingTenantBySlug;
            }
          }
          
          // Nur erstellen, wenn noch kein Tenant gefunden wurde
          if (!tenant) {
            logger.info('Auto-creating tenant from auth.mojo in getTenantChannelConfigs', {
              tenantId: idParam,
              tenantName: activeTenant.name,
              userId: user?.id,
            });
            
            try {
              tenant = await tenantService.createTenant(
                {
                  name: activeTenant.name,
                  slug: activeTenant.slug || `tenant-${idParam.substring(0, 8)}`,
                  clerk_org_id: activeTenant.clerkOrgId,
                  is_personal: activeTenant.isPersonal || false,
                  platform_fee_percent: 3.9,
                  id: idParam, // KISS: Use CUID from auth.mojo directly
                } as any,
                req.headers['x-request-id'] as string,
                user?.id || 'system'
              );
            } catch (error: any) {
              // KISS: Wenn Fehler wegen Duplicate Key, versuche den bestehenden Tenant zu finden
              if (error.message?.includes('duplicate key')) {
                logger.warn('Tenant creation failed due to duplicate key, trying to find existing tenant', {
                  error: error.message,
                  clerkOrgId: activeTenant.clerkOrgId,
                  slug: activeTenant.slug,
                });
                
                // Versuche zuerst nach clerk_org_id
                if (activeTenant.clerkOrgId) {
                  const existingByClerkOrgId = await tenantService.getTenantByClerkOrgId(activeTenant.clerkOrgId);
                  if (existingByClerkOrgId) {
                    tenant = existingByClerkOrgId;
                  }
                }
                
                // Falls immer noch nicht gefunden, versuche nach Slug
                if (!tenant && activeTenant.slug) {
                  const existingBySlug = await tenantService.getTenantBySlug(activeTenant.slug);
                  if (existingBySlug) {
                    tenant = existingBySlug;
                  }
                }
                
                // Wenn immer noch nicht gefunden, werfe Fehler
                if (!tenant) {
                  throw error;
                }
              } else {
                throw error; // Re-throw other errors
              }
            }
          }
        }
      }
    }

    if (!tenant) {
      res.status(404).json({
        success: false,
        error: { code: 'TENANT_NOT_FOUND', message: 'Tenant not found' },
      });
      return;
    }

    const configs = await tenantChannelConfigService.getAllChannelConfigs(tenant.id);

    res.status(200).json({
      success: true,
      data: configs,
    });
    } catch (error: any) {
      logger.error('Error getting tenant channel configs', {
        error: error.message,
        stack: error.stack,
        tenantId: idParam,
        userId: (req as any).user?.id,
        activeTenant: (req as any).activeTenant,
        hasActiveTenant: !!(req as any).activeTenant,
      });
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to get channel configs',
        },
      });
    }
}

/**
 * Get single channel config for a tenant
 * GET /api/v1/tenants/:id/channels/:channel
 */
export async function getTenantChannelConfig(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = await resolveTenantId(req.params.id, req);
    if (!tenantId) {
      res.status(404).json({
        success: false,
        error: { code: 'TENANT_NOT_FOUND', message: 'Tenant not found' },
      });
      return;
    }

    const config = await tenantChannelConfigService.getChannelConfig(tenantId, req.params.channel);

    res.status(200).json({
      success: true,
      data: config,
    });
  } catch (error: any) {
    logger.error('Error getting tenant channel config', { error: error.message });
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Failed to get channel config' },
    });
  }
}

/**
 * Update channel config for a tenant
 * PUT /api/v1/tenants/:id/channels/:channel
 */
export async function updateTenantChannelConfig(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = await resolveTenantId(req.params.id, req);
    if (!tenantId) {
      res.status(404).json({
        success: false,
        error: { code: 'TENANT_NOT_FOUND', message: 'Tenant not found' },
      });
      return;
    }

    const channel = req.params.channel;
    const validChannels = ['woocommerce', 'shopify', 'pos', 'api'];
    if (!validChannels.includes(channel.toLowerCase())) {
      res.status(400).json({
        success: false,
        error: { 
          code: 'INVALID_CHANNEL', 
          message: `Invalid channel. Must be one of: ${validChannels.join(', ')}` 
        },
      });
      return;
    }

    const { enabled, consumer_key, consumer_secret, base_url, callback_url, webhook_url, config, shadow_mode } = req.body;

    // Get current config to check if shadow_mode is changing
    const currentConfig = await tenantChannelConfigService.getChannelConfig(tenantId, channel);
    const currentShadowMode = currentConfig?.config?.shadow_mode ?? true;
    const newShadowMode = shadow_mode ?? currentShadowMode;
    
    
    // Prepare config with shadow_mode
    // ✅ use_payment_hub ist in channel_configs, nicht tenant_channel_configs
    const updatedConfigData: Record<string, any> = {
      ...(currentConfig?.config || {}),
      ...(config || {}),
      shadow_mode: newShadowMode,
    };
    
    // If switching from shadow_mode to invoice mode, set invoice_mode_enabled_at
    if (currentShadowMode === true && newShadowMode === false) {
      updatedConfigData.invoice_mode_enabled_at = new Date().toISOString();
      logger.info('Invoice mode enabled for channel', { tenantId, channel, enabledAt: updatedConfigData.invoice_mode_enabled_at });
    }

    const updatedConfig = await tenantChannelConfigService.upsertChannelConfig(tenantId, channel, {
      enabled,
      consumer_key,
      consumer_secret,
      base_url,
      callback_url,
      webhook_url,
      config: updatedConfigData,
    });

    res.status(200).json({
      success: true,
      message: `Channel ${channel} configuration updated`,
      data: updatedConfig,
    });
  } catch (error: any) {
    logger.error('Error updating tenant channel config', { error: error.message });
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Failed to update channel config' },
    });
  }
}

/**
 * Test channel connection for a tenant
 * POST /api/v1/tenants/:id/channels/:channel/test
 */
export async function testTenantChannelConnection(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = await resolveTenantId(req.params.id, req);
    if (!tenantId) {
      res.status(404).json({
        success: false,
        error: { code: 'TENANT_NOT_FOUND', message: 'Tenant not found' },
      });
      return;
    }

    const channel = req.params.channel;
    
    // Get decrypted credentials
    const apiKey = await tenantChannelConfigService.getDecryptedConsumerKey(tenantId, channel);
    const apiSecret = await tenantChannelConfigService.getDecryptedConsumerSecret(tenantId, channel);
    const config = await tenantChannelConfigService.getChannelConfig(tenantId, channel);

    if (!config?.base_url) {
      await tenantChannelConfigService.updateTestStatus(tenantId, channel, 'failed', 'Keine Base-URL konfiguriert');
      res.status(400).json({
        success: false,
        error: { code: 'MISSING_CONFIG', message: 'Keine Base-URL konfiguriert' },
      });
      return;
    }

    // Test based on channel type
    if (channel === 'woocommerce') {
      const baseUrl = config.base_url.replace(/\/$/, '');
      const testUrl = `${baseUrl}/wp-json/wc/v3/system_status`;
      
      if (!apiKey || !apiSecret) {
        await tenantChannelConfigService.updateTestStatus(tenantId, channel, 'failed', 'API-Keys fehlen');
        res.status(400).json({
          success: false,
          error: {
            code: 'MISSING_CREDENTIALS',
            message: 'API-Keys fehlen. Bitte Consumer Key und Consumer Secret eingeben.',
          },
        });
        return;
      }

      logger.info('Testing WooCommerce connection', {
        tenantId,
        baseUrl: config.base_url,
        testUrl,
        apiKeyPrefix: apiKey.substring(0, 10) + '...',
        apiSecretPrefix: apiSecret.substring(0, 10) + '...',
      });
      
      try {
        // Simple WooCommerce API test - try to get system status
        const authHeader = 'Basic ' + Buffer.from(`${apiKey}:${apiSecret}`).toString('base64');

        logger.debug('Making WooCommerce API request', {
          testUrl,
          hasAuth: !!authHeader,
        });

        const response = await fetch(testUrl, {
          method: 'GET',
          headers: {
            'Authorization': authHeader,
            'Content-Type': 'application/json',
          },
        });

        if (response.ok) {
          await tenantChannelConfigService.updateTestStatus(tenantId, channel, 'success', 'Verbindung erfolgreich');
          res.status(200).json({
            success: true,
            message: 'WooCommerce-Verbindung erfolgreich',
          });
        } else {
          const errorText = await response.text();
          const errorMessage = `HTTP ${response.status}: ${errorText.substring(0, 200)}`;
          logger.error('WooCommerce connection test failed', {
            tenantId,
            channel,
            status: response.status,
            error: errorText,
            testUrl,
          });
          await tenantChannelConfigService.updateTestStatus(tenantId, channel, 'failed', errorMessage);
          res.status(400).json({
            success: false,
            error: {
              code: 'CONNECTION_FAILED',
              message: `WooCommerce-Verbindung fehlgeschlagen: ${errorMessage}`,
            },
          });
        }
      } catch (fetchError: any) {
        logger.error('WooCommerce connection test error', {
          tenantId,
          channel,
          error: fetchError.message,
          stack: fetchError.stack,
          testUrl,
        });
        await tenantChannelConfigService.updateTestStatus(tenantId, channel, 'failed', fetchError.message);
        res.status(500).json({
          success: false,
          error: {
            code: 'CONNECTION_ERROR',
            message: `Verbindungsfehler: ${fetchError.message}`,
          },
        });
      }
    } else {
      // Other channels - just mark as pending
      await tenantChannelConfigService.updateTestStatus(tenantId, channel, 'pending', 'Test nicht implementiert');
      res.status(200).json({
        success: true,
        message: 'Test für diesen Kanal nicht verfügbar',
      });
    }
  } catch (error: any) {
    logger.error('Error testing tenant channel connection', { error: error.message });
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Failed to test connection' },
    });
  }
}

/**
 * Sync WooCommerce orders for a tenant
 * POST /api/v1/tenants/:id/channels/woocommerce/sync
 */
export async function syncWooCommerceOrders(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = await resolveTenantId(req.params.id, req);
    if (!tenantId) {
      res.status(404).json({
        success: false,
        error: { code: 'TENANT_NOT_FOUND', message: 'Tenant not found' },
      });
      return;
    }

    logger.info('Starting WooCommerce sync via API', { tenantId });

    const result = await woocommerceSyncService.syncOrders(tenantId);

    res.status(200).json({
      success: true,
      message: 'WooCommerce sync completed',
      data: result,
    });
  } catch (error: any) {
    logger.error('Error syncing WooCommerce orders', { error: error.message });
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: error.message || 'Failed to sync orders' },
    });
  }
}

// Removed UUID/CUID validation functions - KISS: Direct lookup supports both formats

/**
 * GET /api/v1/tenants/:id/stripe-connect/dashboard-link
 * Generate a Stripe Express Dashboard login link for the tenant
 */
export async function getStripeDashboardLink(req: Request, res: Response): Promise<void> {
  try {
    const tenantId = await resolveTenantId(req.params.id, req);
    if (!tenantId) {
      res.status(404).json({
        success: false,
        error: { message: 'Tenant not found', code: 'TENANT_NOT_FOUND' },
      });
      return;
    }

    const url = await stripeConnectService.createDashboardLoginLink(tenantId);

    res.status(200).json({ success: true, data: { url } });
  } catch (error: any) {
    logger.error('Error creating Stripe Dashboard link', {
      tenantId: req.params.id,
      error: error.message,
    });

    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({
      success: false,
      error: {
        message: error.userMessage || error.message || 'Failed to create dashboard link',
        code: error.errorCode || 'INTERNAL_ERROR',
      },
    });
  }
}

/**
 * Helper: Resolve tenant ID from param
 * KISS: payments.mojo verwendet jetzt direkt auth.mojo Tenant-IDs (CUIDs)
 * Supports: CUID (auth.mojo), Clerk org ID (org_...), UUID (backwards compatibility)
 * Returns null if no tenant found - caller should handle appropriately.
 */
async function resolveTenantId(idParam: string, _req: Request): Promise<string | null> {
  // 1. Clerk Organization ID (org_...)
  if (idParam.startsWith('org_')) {
    const tenant = await tenantService.getTenantByClerkOrgId(idParam);
    return tenant?.id || null;
  }
  
  // 2. KISS: Direkter Lookup - ID kann jetzt CUID (auth.mojo) oder UUID sein
  const tenant = await tenantService.getTenantById(idParam);
  return tenant?.id || null;
}
