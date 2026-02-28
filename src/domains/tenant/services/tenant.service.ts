/**
 * Tenant Service
 * Business logic layer for tenant operations
 * Handles tenant CRUD, validation, and status management
 * 
 * Tenant Lifecycle:
 * - PENDING: Tenant just created (Clerk org mapped), no channels or Stripe yet
 * - ONBOARDING: At least one channel connected, but Stripe not yet connected
 * - ACTIVE: Stripe connected, can receive payments
 * - RESTRICTED: Account restricted (compliance issues, manual review, etc.)
 */

import { tenantRepository } from '../repositories';
import { Tenant, CreateTenantInput, UpdateTenantInput, TenantStatus, canReceivePayments, needsOnboarding } from '../models';
import { logger } from '../../../infrastructure/logging/logger';
import {
  NotFoundError,
  ValidationError,
  BusinessLogicError,
  ErrorCode,
  getUserMessage,
} from '../../../infrastructure/errors';
import { auditLogService } from '../../../infrastructure/audit';
import { demoDataService } from './demo-data.service';
import { simpleCache } from '../../../infrastructure/cache/simple-cache';

export class TenantService {
  /**
   * Create a new tenant
   * - Validates input
   * - Creates tenant with default status 'pending'
   */
  async createTenant(
    input: CreateTenantInput,
    requestId?: string,
    changedBy: string = 'system'
  ): Promise<Tenant> {
    this.validateCreateTenantInput(input);

    // KISS: Wenn id im Input vorhanden ist (z.B. CUID von auth.mojo), verwende sie direkt
    const createInput: any = {
      name: input.name,
      slug: input.slug,
      clerk_org_id: input.clerk_org_id,
      is_personal: input.is_personal || false,
      platform_fee_percent: input.platform_fee_percent || 2.0,
      metadata: input.metadata,
    };
    
    // KISS: ID aus Input übergeben (falls vorhanden - z.B. CUID von auth.mojo)
    if ((input as any).id) {
      createInput.id = (input as any).id;
    }

    const tenant = await tenantRepository.create(createInput);

    // Log creation to audit log
    await auditLogService.log({
      entity_type: 'tenant',
      entity_id: tenant.id,
      action: 'create',
      changed_by: changedBy,
      change_reason: 'Tenant created',
      request_id: requestId,
      metadata: {
        name: tenant.name,
        platform_fee_percent: tenant.platform_fee_percent,
      },
    });

    logger.info('Tenant created', {
      tenantId: tenant.id,
      name: tenant.name,
      isPersonal: tenant.is_personal,
    });

    // KISS: Demo-Daten nur für Organisationen erstellen (nicht für persönliche Tenants)
    // Persönliche Tenants sind für einzelne Nutzer und sollten keine Demo-Daten haben
    if (!tenant.is_personal) {
      try {
        await demoDataService.createDemoData(tenant.id);
        logger.info('Demo data created for new organization tenant', { tenantId: tenant.id });
      } catch (error) {
        // Log error but don't fail tenant creation
        logger.error('Failed to create demo data for new tenant', {
          tenantId: tenant.id,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    } else {
      logger.debug('Skipping demo data creation for personal tenant', { tenantId: tenant.id });
    }

    return tenant;
  }

  /**
   * Get tenant by ID
   * Uses cache to reduce database queries (TTL: 5 minutes)
   */
  async getTenantById(id: string): Promise<Tenant | null> {
    const cacheKey = `tenant:${id}`;
    
    // Try cache first
    const cached = simpleCache.get<Tenant>(cacheKey);
    if (cached) {
      return cached;
    }
    
    // Fetch from database
    const tenant = await tenantRepository.findById(id);
    
    // Cache if found (TTL: 5 minutes)
    if (tenant) {
      simpleCache.set(cacheKey, tenant, 5 * 60 * 1000);
    }
    
    return tenant;
  }

  /**
   * Get tenant by Clerk Organization ID
   * Uses cache to reduce database queries (TTL: 5 minutes)
   */
  async getTenantByClerkOrgId(clerkOrgId: string): Promise<Tenant | null> {
    const cacheKey = `tenant:clerk:${clerkOrgId}`;
    
    // Try cache first
    const cached = simpleCache.get<Tenant>(cacheKey);
    if (cached) {
      return cached;
    }
    
    // Fetch from database
    const tenant = await tenantRepository.findByClerkOrgId(clerkOrgId);
    
    // Cache if found (TTL: 5 minutes)
    if (tenant) {
      simpleCache.set(cacheKey, tenant, 5 * 60 * 1000);
      // Also cache by ID for faster lookups
      simpleCache.set(`tenant:${tenant.id}`, tenant, 5 * 60 * 1000);
    }
    
    return tenant;
  }

  /**
   * Get tenant by slug
   * Uses cache to reduce database queries (TTL: 5 minutes)
   */
  async getTenantBySlug(slug: string): Promise<Tenant | null> {
    const cacheKey = `tenant:slug:${slug}`;
    
    // Try cache first
    const cached = simpleCache.get<Tenant>(cacheKey);
    if (cached) {
      return cached;
    }
    
    // Fetch from database
    const tenant = await tenantRepository.findBySlug(slug);
    
    // Cache if found (TTL: 5 minutes)
    if (tenant) {
      simpleCache.set(cacheKey, tenant, 5 * 60 * 1000);
      // Also cache by ID for faster lookups
      simpleCache.set(`tenant:${tenant.id}`, tenant, 5 * 60 * 1000);
    }
    
    return tenant;
  }

  /**
   * Get tenant by Stripe Connected Account ID
   */
  async getTenantByStripeAccountId(stripeAccountId: string): Promise<Tenant | null> {
    return await tenantRepository.findByStripeAccountId(stripeAccountId);
  }

  /**
   * Get tenant by auth.mojo Tenant ID (CUID format)
   * auth.mojo uses its own tenant IDs (e.g., cmk2vlq220001g2qcp3hmfyhg)
   * These are stored in metadata.auth_tenant_id
   */
  async getTenantByAuthTenantId(authTenantId: string): Promise<Tenant | null> {
    const cacheKey = `tenant:auth:${authTenantId}`;
    
    // Try cache first
    const cached = simpleCache.get<Tenant>(cacheKey);
    if (cached) {
      return cached;
    }
    
    // Fetch from database
    const tenant = await tenantRepository.findByAuthTenantId(authTenantId);
    
    // Cache if found (TTL: 5 minutes)
    if (tenant) {
      simpleCache.set(cacheKey, tenant, 5 * 60 * 1000);
      // Also cache by ID for faster lookups
      simpleCache.set(`tenant:${tenant.id}`, tenant, 5 * 60 * 1000);
    }
    
    return tenant;
  }

  /**
   * Get all tenants
   */
  async getAllTenants(limit: number = 100, offset: number = 0): Promise<Tenant[]> {
    return await tenantRepository.findAll(limit, offset);
  }

  /**
   * Get all tenants with search, filtering, and pagination
   * Returns total count for pagination metadata
   */
  async queryTenants(options: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
  }): Promise<{ tenants: Tenant[]; total: number }> {
    return await tenantRepository.findAllWithSearch(options);
  }

  /**
   * Get tenants by status
   */
  async getTenantsByStatus(status: TenantStatus, limit: number = 100): Promise<Tenant[]> {
    return await tenantRepository.findByStatus(status, limit);
  }

  /**
   * Update tenant
   * - Validates input
   * - Updates tenant
   */
  async updateTenant(
    tenantId: string,
    input: UpdateTenantInput,
    requestId?: string,
    changedBy: string = 'system'
  ): Promise<Tenant> {
    const tenant = await tenantRepository.findById(tenantId);
    if (!tenant) {
      throw new NotFoundError(
        ErrorCode.TENANT_NOT_FOUND,
        `Tenant ${tenantId} not found`,
        getUserMessage(ErrorCode.TENANT_NOT_FOUND),
        { tenantId }
      );
    }

    this.validateUpdateTenantInput(input);

    const updatedTenant = await tenantRepository.update(tenantId, input);
    if (!updatedTenant) {
      throw new NotFoundError(
        ErrorCode.TENANT_NOT_FOUND,
        `Tenant ${tenantId} not found`,
        getUserMessage(ErrorCode.TENANT_NOT_FOUND),
        { tenantId }
      );
    }

    // Log update to audit log
    await auditLogService.log({
      entity_type: 'tenant',
      entity_id: tenantId,
      action: 'update',
      changed_by: changedBy,
      change_reason: 'Tenant updated',
      request_id: requestId,
      metadata: {
        changes: input,
      },
    });

    logger.info('Tenant updated', {
      tenantId,
      changes: input,
    });

    // Invalidate cache
    simpleCache.delete(`tenant:${tenantId}`);
    if (updatedTenant.clerk_org_id) {
      simpleCache.delete(`tenant:clerk:${updatedTenant.clerk_org_id}`);
    }
    if (updatedTenant.stripe_connected_account_id) {
      simpleCache.delete(`tenant:stripe:${updatedTenant.stripe_connected_account_id}`);
    }

    return updatedTenant;
  }

  /**
   * Update tenant status
   * - Validates status transition
   * - Updates tenant status
   */
  async updateTenantStatus(
    tenantId: string,
    newStatus: TenantStatus,
    requestId?: string,
    changedBy: string = 'system',
    reason?: string
  ): Promise<void> {
    const tenant = await tenantRepository.findById(tenantId);
    if (!tenant) {
      throw new NotFoundError(
        ErrorCode.TENANT_NOT_FOUND,
        `Tenant ${tenantId} not found`,
        getUserMessage(ErrorCode.TENANT_NOT_FOUND),
        { tenantId }
      );
    }

    // Validate status transition
    if (tenant.status === newStatus) {
      return; // No change needed
    }

    // Allow any status transition for now (can be restricted later)
    await tenantRepository.update(tenantId, {
      status: newStatus,
    });

    // Log status change to audit log
    await auditLogService.logStatusChange(
      'tenant',
      tenantId,
      tenant.status,
      newStatus,
      changedBy,
      reason,
      requestId
    );

    logger.info('Tenant status updated', {
      tenantId,
      from: tenant.status,
      to: newStatus,
      reason,
    });
  }

  /**
   * Transition tenant to ONBOARDING status
   * Called when first channel is connected
   * Only transitions if current status is PENDING
   */
  async transitionToOnboarding(
    tenantId: string,
    requestId?: string,
    changedBy: string = 'system'
  ): Promise<void> {
    const tenant = await tenantRepository.findById(tenantId);
    if (!tenant) {
      throw new NotFoundError(
        ErrorCode.TENANT_NOT_FOUND,
        `Tenant ${tenantId} not found`,
        getUserMessage(ErrorCode.TENANT_NOT_FOUND),
        { tenantId }
      );
    }

    // Only transition from PENDING to ONBOARDING
    if (tenant.status !== TenantStatus.PENDING) {
      logger.debug('Tenant not in PENDING status, skipping transition to ONBOARDING', {
        tenantId,
        currentStatus: tenant.status,
      });
      return;
    }

    await this.updateTenantStatus(
      tenantId,
      TenantStatus.ONBOARDING,
      requestId,
      changedBy,
      'First channel connected'
    );

    logger.info('Tenant transitioned to ONBOARDING', {
      tenantId,
      previousStatus: tenant.status,
    });
  }

  /**
   * Transition tenant to ACTIVE status
   * Called when Stripe Connect is successfully connected
   * Only transitions if Stripe account ID is set
   */
  async transitionToActive(
    tenantId: string,
    stripeAccountId: string,
    requestId?: string,
    changedBy: string = 'system'
  ): Promise<void> {
    const tenant = await tenantRepository.findById(tenantId);
    if (!tenant) {
      throw new NotFoundError(
        ErrorCode.TENANT_NOT_FOUND,
        `Tenant ${tenantId} not found`,
        getUserMessage(ErrorCode.TENANT_NOT_FOUND),
        { tenantId }
      );
    }

    // Don't transition if already active or restricted
    if (tenant.status === TenantStatus.ACTIVE || tenant.status === TenantStatus.RESTRICTED) {
      logger.debug('Tenant already active or restricted, skipping transition', {
        tenantId,
        currentStatus: tenant.status,
      });
      return;
    }

    await this.updateTenantStatus(
      tenantId,
      TenantStatus.ACTIVE,
      requestId,
      changedBy,
      `Stripe Connect account connected: ${stripeAccountId}`
    );

    // Clear demo data now that tenant is active
    try {
      const demoDataStats = await demoDataService.getDemoDataStats(tenantId);
      if (demoDataStats.hasDemoData) {
        const cleared = await demoDataService.clearDemoData(tenantId);
        logger.info('Demo data cleared for tenant transitioning to ACTIVE', {
          tenantId,
          ordersDeleted: cleared.ordersDeleted,
          customersDeleted: cleared.customersDeleted,
          paymentsDeleted: cleared.paymentsDeleted,
        });
      }
    } catch (error) {
      // Log error but don't fail the transition
      logger.error('Failed to clear demo data during transition to ACTIVE', {
        tenantId,
        error: error instanceof Error ? error.message : String(error),
      });
    }

    logger.info('Tenant transitioned to ACTIVE', {
      tenantId,
      stripeAccountId,
      previousStatus: tenant.status,
    });
  }

  /**
   * Check if tenant can receive payments
   * Returns false if tenant is not ACTIVE
   */
  canReceivePayments(tenant: Tenant): boolean {
    return canReceivePayments(tenant.status);
  }

  /**
   * Check if tenant needs to complete onboarding
   * Returns true if tenant is PENDING or ONBOARDING
   */
  needsOnboarding(tenant: Tenant): boolean {
    return needsOnboarding(tenant.status);
  }

  /**
   * Validate tenant can process payment
   * Throws error if tenant is not ACTIVE
   */
  validateCanProcessPayment(tenant: Tenant): void {
    if (!canReceivePayments(tenant.status)) {
      throw new BusinessLogicError(
        ErrorCode.TENANT_NOT_ACTIVE,
        `Tenant ${tenant.id} is not active and cannot process payments`,
        'Bitte verbinde zuerst deinen Stripe-Account, um Zahlungen zu empfangen.',
        { 
          tenantId: tenant.id, 
          status: tenant.status,
          requiredStatus: TenantStatus.ACTIVE,
        }
      );
    }

    if (!tenant.stripe_connected_account_id) {
      throw new BusinessLogicError(
        ErrorCode.STRIPE_ACCOUNT_NOT_CONNECTED,
        `Tenant ${tenant.id} has no Stripe account connected`,
        'Bitte verbinde zuerst deinen Stripe-Account, um Zahlungen zu empfangen.',
        { tenantId: tenant.id }
      );
    }
  }

  /**
   * Get onboarding status summary for a tenant
   */
  async getOnboardingStatus(tenantId: string): Promise<{
    status: TenantStatus;
    hasChannels: boolean;
    hasStripe: boolean;
    canReceivePayments: boolean;
    nextStep: 'connect-channel' | 'connect-stripe' | 'complete';
  }> {
    const tenant = await tenantRepository.findById(tenantId);
    if (!tenant) {
      throw new NotFoundError(
        ErrorCode.TENANT_NOT_FOUND,
        `Tenant ${tenantId} not found`,
        getUserMessage(ErrorCode.TENANT_NOT_FOUND),
        { tenantId }
      );
    }

    const hasStripe = !!tenant.stripe_connected_account_id;
    // Note: hasChannels is determined by whether status is ONBOARDING or ACTIVE
    const hasChannels = tenant.status !== TenantStatus.PENDING;
    const canReceive = canReceivePayments(tenant.status);

    let nextStep: 'connect-channel' | 'connect-stripe' | 'complete';
    if (!hasChannels) {
      nextStep = 'connect-channel';
    } else if (!hasStripe) {
      nextStep = 'connect-stripe';
    } else {
      nextStep = 'complete';
    }

    return {
      status: tenant.status,
      hasChannels,
      hasStripe,
      canReceivePayments: canReceive,
      nextStep,
    };
  }

  /**
   * Check if tenant has demo data
   */
  async hasDemoData(tenantId: string): Promise<boolean> {
    return await demoDataService.hasDemoData(tenantId);
  }

  /**
   * Get demo data statistics for a tenant
   */
  async getDemoDataStats(tenantId: string): Promise<{
    hasDemoData: boolean;
    demoOrderCount: number;
    demoCustomerCount: number;
    demoRevenue: number;
  }> {
    return await demoDataService.getDemoDataStats(tenantId);
  }

  /**
   * Manually clear demo data for a tenant
   * Can be called by tenant admin if they want to clear demo data before going active
   */
  async clearDemoData(
    tenantId: string,
    requestId?: string,
    changedBy: string = 'system'
  ): Promise<{
    customersDeleted: number;
    ordersDeleted: number;
    paymentsDeleted: number;
  }> {
    const tenant = await tenantRepository.findById(tenantId);
    if (!tenant) {
      throw new NotFoundError(
        ErrorCode.TENANT_NOT_FOUND,
        `Tenant ${tenantId} not found`,
        getUserMessage(ErrorCode.TENANT_NOT_FOUND),
        { tenantId }
      );
    }

    const result = await demoDataService.clearDemoData(tenantId);

    // Log to audit
    await auditLogService.log({
      entity_type: 'tenant',
      entity_id: tenantId,
      action: 'clear_demo_data',
      changed_by: changedBy,
      change_reason: 'Demo data manually cleared',
      request_id: requestId,
      metadata: result,
    });

    return result;
  }

  /**
   * Validate create tenant input
   */
  private validateCreateTenantInput(input: CreateTenantInput): void {
    if (!input.name || input.name.trim().length === 0) {
      throw new ValidationError(
        ErrorCode.TENANT_NAME_REQUIRED,
        'name is required',
        getUserMessage(ErrorCode.TENANT_NAME_REQUIRED)
      );
    }

    if (input.name.length > 255) {
      throw new ValidationError(
        ErrorCode.TENANT_NAME_TOO_LONG,
        'name must be 255 characters or less',
        getUserMessage(ErrorCode.TENANT_NAME_TOO_LONG)
      );
    }

    if (input.platform_fee_percent !== undefined) {
      if (input.platform_fee_percent < 0 || input.platform_fee_percent > 100) {
        throw new ValidationError(
          ErrorCode.TENANT_PLATFORM_FEE_INVALID,
          'platform_fee_percent must be between 0 and 100',
          getUserMessage(ErrorCode.TENANT_PLATFORM_FEE_INVALID),
          { platform_fee_percent: input.platform_fee_percent }
        );
      }
    }
  }

  /**
   * Validate update tenant input
   */
  private validateUpdateTenantInput(input: UpdateTenantInput): void {
    if (input.name !== undefined) {
      if (!input.name || input.name.trim().length === 0) {
        throw new ValidationError(
          ErrorCode.TENANT_NAME_REQUIRED,
          'name is required',
          getUserMessage(ErrorCode.TENANT_NAME_REQUIRED)
        );
      }

      if (input.name.length > 255) {
        throw new ValidationError(
          ErrorCode.TENANT_NAME_TOO_LONG,
          'name must be 255 characters or less',
          getUserMessage(ErrorCode.TENANT_NAME_TOO_LONG)
        );
      }
    }

    if (input.platform_fee_percent !== undefined) {
      if (input.platform_fee_percent < 0 || input.platform_fee_percent > 100) {
        throw new ValidationError(
          ErrorCode.TENANT_PLATFORM_FEE_INVALID,
          'platform_fee_percent must be between 0 and 100',
          getUserMessage(ErrorCode.TENANT_PLATFORM_FEE_INVALID),
          { platform_fee_percent: input.platform_fee_percent }
        );
      }
    }
  }
}

export const tenantService = new TenantService();
