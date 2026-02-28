/**
 * Tenant Repository
 * Data access layer for tenants table
 * Implements Repository Pattern with CRUD operations
 */

import { db } from '../../../infrastructure/database';
import { Tenant, CreateTenantInput, UpdateTenantInput } from '../models';
import { parseMetadata, parseFloatSafe } from '../../../utils/database-helpers';
import { createId } from '../../../utils/id';

export class TenantRepository {
  private readonly tableName = 'tenants';

  /**
   * Create a new tenant
   */
  async create(input: CreateTenantInput): Promise<Tenant> {
    // Generate slug from name if not provided
    const slug = input.slug || this.generateSlug(input.name);

    const insertData: any = {
      name: input.name,
      slug,
      clerk_org_id: input.clerk_org_id || null,
      is_personal: input.is_personal || false,
      platform_fee_percent: input.platform_fee_percent || 2.0,
      status: 'pending',
      metadata: input.metadata ? JSON.stringify(input.metadata) : '{}',
    };

    // KISS: If ID is provided (e.g., CUID from auth.mojo), use it directly
    // Otherwise, generate a new CUID (consistent with other tables)
    if ((input as any).id) {
      insertData.id = (input as any).id;
    } else {
      insertData.id = createId();
    }

    const [tenant] = await db(this.tableName)
      .insert(insertData)
      .returning('*');

    return this.mapToTenant(tenant);
  }

  /**
   * Generate slug from name
   */
  private generateSlug(name: string): string {
    return (
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .substring(0, 63) || 'tenant'
    );
  }

  /**
   * Find tenant by ID or clerk_org_id (KISS: accepts both)
   */
  async findById(id: string): Promise<Tenant | null> {
    // If ID starts with 'org_', it's a Clerk org ID
    if (id.startsWith('org_')) {
      return this.findByClerkOrgId(id);
    }
    
    const tenant = await db(this.tableName).where({ id }).first();
    if (!tenant) {
      return null;
    }
    return this.mapToTenant(tenant);
  }

  /**
   * Resolve tenant by any identifier (clerk_org_id, internal ID, or slug)
   * Returns clerk_org_id as the canonical identifier
   */
  async resolveToClerkOrgId(identifier: string): Promise<string | null> {
    if (identifier.startsWith('org_')) {
      return identifier; // Already a clerk_org_id
    }
    
    // Try to find by internal ID
    const tenant = await db(this.tableName).where({ id: identifier }).first();
    if (tenant?.clerk_org_id) {
      return tenant.clerk_org_id;
    }
    
    // Try to find by slug
    const tenantBySlug = await db(this.tableName).where({ slug: identifier }).first();
    if (tenantBySlug?.clerk_org_id) {
      return tenantBySlug.clerk_org_id;
    }
    
    return null;
  }

  /**
   * Find tenant by slug
   * Required for @gkeferstein/tenant compatibility
   */
  async findBySlug(slug: string): Promise<Tenant | null> {
    const tenant = await db(this.tableName).where({ slug }).first();
    if (!tenant) {
      return null;
    }
    return this.mapToTenant(tenant);
  }

  /**
   * Find tenant by Clerk Organization ID
   * Required for @gkeferstein/tenant compatibility
   */
  async findByClerkOrgId(clerkOrgId: string): Promise<Tenant | null> {
    const tenant = await db(this.tableName).where({ clerk_org_id: clerkOrgId }).first();
    if (!tenant) {
      return null;
    }
    return this.mapToTenant(tenant);
  }

  /**
   * Find tenant by auth.mojo Tenant ID
   * auth.mojo uses its own tenant IDs (e.g., cmk2vlq220001g2qcp3hmfyhg)
   * These are stored in metadata.auth_tenant_id or matched by slug/name
   */
  async findByAuthTenantId(authTenantId: string): Promise<Tenant | null> {
    // First, try to find by metadata (if auth_tenant_id is stored)
    const tenantByMetadata = await db(this.tableName)
      .whereRaw("metadata->>'auth_tenant_id' = ?", [authTenantId])
      .first();
    
    if (tenantByMetadata) {
      return this.mapToTenant(tenantByMetadata);
    }
    
    // Fallback: Try to find by similar slug pattern
    // auth.mojo tenant IDs often contain parts that match slugs
    // This is a best-effort match for migration scenarios
    return null;
  }

  /**
   * Update tenant with auth.mojo tenant ID mapping
   */
  async setAuthTenantId(tenantId: string, authTenantId: string): Promise<Tenant | null> {
    const tenant = await this.findById(tenantId);
    if (!tenant) return null;
    
    const metadata = { ...tenant.metadata, auth_tenant_id: authTenantId };
    return this.update(tenantId, { metadata });
  }

  /**
   * Find tenant by Stripe Connected Account ID
   */
  async findByStripeAccountId(stripeAccountId: string): Promise<Tenant | null> {
    const tenant = await db(this.tableName)
      .where({ stripe_connected_account_id: stripeAccountId })
      .first();
    if (!tenant) {
      return null;
    }
    return this.mapToTenant(tenant);
  }

  /**
   * Find all tenants
   */
  async findAll(limit: number = 100, offset: number = 0): Promise<Tenant[]> {
    const tenants = await db(this.tableName)
      .orderBy('created_at', 'desc')
      .limit(limit)
      .offset(offset);
    return tenants.map((t) => this.mapToTenant(t));
  }

  /**
   * Find tenants with search, status filter, and pagination
   * Searches across name, company_name, and company_email
   */
  async findAllWithSearch(options: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
  }): Promise<{ tenants: Tenant[]; total: number }> {
    const limit = Math.min(options.limit || 50, 1000);
    const page = Math.max(options.page || 1, 1);
    const offset = (page - 1) * limit;

    const query = db(this.tableName);

    // Apply status filter
    if (options.status) {
      query.where('status', options.status);
    }

    // Apply search filter (ILIKE for case-insensitive search)
    if (options.search && options.search.trim()) {
      const searchTerm = `%${options.search.trim()}%`;
      query.where(function (this: any) {
        this.whereILike('name', searchTerm)
          .orWhereILike('company_name', searchTerm)
          .orWhereILike('company_email', searchTerm);
      });
    }

    // Get total count
    const totalResult = await query.clone().count('* as count').first();
    const total = parseInt((totalResult?.count as string) || '0', 10);

    // Apply ordering and pagination
    const tenants = await query
      .orderBy('created_at', 'desc')
      .limit(limit)
      .offset(offset);

    return {
      tenants: tenants.map((t: any) => this.mapToTenant(t)),
      total,
    };
  }

  /**
   * Find tenants by status
   */
  async findByStatus(status: string, limit: number = 100): Promise<Tenant[]> {
    const tenants = await db(this.tableName)
      .where({ status })
      .orderBy('created_at', 'desc')
      .limit(limit);
    return tenants.map((t) => this.mapToTenant(t));
  }

  /**
   * Update tenant (accepts clerk_org_id or internal ID)
   */
  async update(tenantId: string, input: UpdateTenantInput): Promise<Tenant | null> {
    // Resolve clerk_org_id to internal ID if needed
    let internalId = tenantId;
    if (tenantId.startsWith('org_')) {
      const tenant = await db(this.tableName).where({ clerk_org_id: tenantId }).first();
      if (!tenant) return null;
      internalId = tenant.id;
    }

    const updateData: any = {
      updated_at: new Date(),
    };

    if (input.name) updateData.name = input.name;
    if (input.slug) updateData.slug = input.slug;
    if (input.clerk_org_id !== undefined) updateData.clerk_org_id = input.clerk_org_id;
    if (input.is_personal !== undefined) updateData.is_personal = input.is_personal;
    if (input.stripe_connected_account_id !== undefined) {
      updateData.stripe_connected_account_id = input.stripe_connected_account_id;
    }
    if (input.platform_fee_percent !== undefined) {
      updateData.platform_fee_percent = input.platform_fee_percent;
    }
    if (input.status) updateData.status = input.status;
    if (input.metadata) updateData.metadata = JSON.stringify(input.metadata);

    // Company information fields
    if (input.company_name !== undefined) updateData.company_name = input.company_name;
    if (input.company_legal_form !== undefined) updateData.company_legal_form = input.company_legal_form;
    if (input.company_address_line1 !== undefined) updateData.company_address_line1 = input.company_address_line1;
    if (input.company_address_line2 !== undefined) updateData.company_address_line2 = input.company_address_line2;
    if (input.company_city !== undefined) updateData.company_city = input.company_city;
    if (input.company_postal_code !== undefined) updateData.company_postal_code = input.company_postal_code;
    if (input.company_country !== undefined) updateData.company_country = input.company_country;
    if (input.company_vat_number !== undefined) updateData.company_vat_number = input.company_vat_number;
    if (input.company_tax_id !== undefined) updateData.company_tax_id = input.company_tax_id;
    if (input.company_email !== undefined) updateData.company_email = input.company_email;
    if (input.company_phone !== undefined) updateData.company_phone = input.company_phone;
    if (input.company_website !== undefined) updateData.company_website = input.company_website;
    if (input.company_bank_name !== undefined) updateData.company_bank_name = input.company_bank_name;
    if (input.company_iban !== undefined) updateData.company_iban = input.company_iban;
    if (input.company_bic !== undefined) updateData.company_bic = input.company_bic;
    if (input.company_register_court !== undefined) updateData.company_register_court = input.company_register_court;
    if (input.company_register_number !== undefined) updateData.company_register_number = input.company_register_number;
    if (input.company_managing_director !== undefined) updateData.company_managing_director = input.company_managing_director;

    const [tenant] = await db(this.tableName)
      .where({ id: internalId })
      .update(updateData)
      .returning('*');

    if (!tenant) {
      return null;
    }

    return this.mapToTenant(tenant);
  }

  /**
   * Delete tenant (soft delete by setting status to restricted)
   * Accepts clerk_org_id or internal ID
   */
  async delete(tenantId: string): Promise<void> {
    // Resolve clerk_org_id to internal ID if needed
    let internalId = tenantId;
    if (tenantId.startsWith('org_')) {
      const tenant = await db(this.tableName).where({ clerk_org_id: tenantId }).first();
      if (!tenant) return;
      internalId = tenant.id;
    }

    await db(this.tableName)
      .where({ id: internalId })
      .update({ status: 'restricted', updated_at: new Date() });
  }

  /**
   * Map database row to Tenant interface
   */
  private mapToTenant(row: any): Tenant {
    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      clerk_org_id: row.clerk_org_id || null,
      is_personal: row.is_personal || false,
      stripe_connected_account_id: row.stripe_connected_account_id,
      platform_fee_percent: parseFloatSafe(row.platform_fee_percent),
      status: row.status,
      metadata: parseMetadata(row.metadata),
      created_at: new Date(row.created_at),
      updated_at: new Date(row.updated_at),
      // Company information
      company_name: row.company_name || undefined,
      company_legal_form: row.company_legal_form || undefined,
      company_address_line1: row.company_address_line1 || undefined,
      company_address_line2: row.company_address_line2 || undefined,
      company_city: row.company_city || undefined,
      company_postal_code: row.company_postal_code || undefined,
      company_country: row.company_country || undefined,
      company_vat_number: row.company_vat_number || undefined,
      company_tax_id: row.company_tax_id || undefined,
      company_email: row.company_email || undefined,
      company_phone: row.company_phone || undefined,
      company_website: row.company_website || undefined,
      company_bank_name: row.company_bank_name || undefined,
      company_iban: row.company_iban || undefined,
      company_bic: row.company_bic || undefined,
      company_register_court: row.company_register_court || undefined,
      company_register_number: row.company_register_number || undefined,
      company_managing_director: row.company_managing_director || undefined,
    };
  }
}

export const tenantRepository = new TenantRepository();
