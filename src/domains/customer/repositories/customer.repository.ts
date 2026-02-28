/**
 * Customer Repository
 * Data access layer for customers table
 */

import { db } from '../../../infrastructure/database';
import { createId } from '../../../utils/id';
import { parseMetadata } from '../../../utils/database-helpers';

export interface Customer {
  id: string;
  tenant_id?: string;
  email: string;
  name?: string;
  first_name?: string;
  last_name?: string;
  phone?: string;
  company?: string;
  company_tax_id?: string;
  vat_number?: string;
  address_line1?: string;
  address_line2?: string;
  city?: string;
  postal_code?: string;
  country?: string;
  metadata: Record<string, any>;
  anonymized?: boolean;
  anonymized_at?: Date;
  anonymization_reason?: string;
  anonymization_request_id?: string;
  created_at: Date;
  updated_at: Date;
}

export interface CreateCustomerInput {
  tenant_id?: string;
  email: string;
  name?: string;
  first_name?: string;
  last_name?: string;
  phone?: string;
  company?: string;
  company_tax_id?: string;
  vat_number?: string;
  address_line1?: string;
  address_line2?: string;
  city?: string;
  postal_code?: string;
  country?: string;
  metadata?: Record<string, any>;
}

export interface UpdateCustomerInput {
  email?: string;
  name?: string;
  first_name?: string;
  last_name?: string;
  phone?: string;
  company?: string;
  company_tax_id?: string;
  vat_number?: string;
  address_line1?: string;
  address_line2?: string;
  city?: string;
  postal_code?: string;
  country?: string;
  metadata?: Record<string, any>;
}

export class CustomerRepository {
  private readonly tableName = 'customers';

  /**
   * Find customer by ID (with optional tenant isolation)
   */
  async findById(id: string, tenantId?: string): Promise<Customer | null> {
    let query = db(this.tableName).where({ id });
    if (tenantId) query = query.where({ tenant_id: tenantId });
    
    const customer = await query.first();
    if (!customer) return null;
    return this.mapToCustomer(customer);
  }

  /**
   * Find customer by email (legacy - without tenant isolation)
   */
  async findByEmail(email: string): Promise<Customer | null> {
    const customer = await db(this.tableName).where({ email }).first();
    if (!customer) {
      return null;
    }
    return this.mapToCustomer(customer);
  }

  /**
   * Find customer by email and tenant (tenant-isolated)
   */
  async findByEmailAndTenant(email: string, tenantId: string): Promise<Customer | null> {
    const customer = await db(this.tableName)
      .where({ email, tenant_id: tenantId })
      .first();
    if (!customer) {
      return null;
    }
    return this.mapToCustomer(customer);
  }

  /**
   * Find all customers for a tenant
   */
  async findByTenant(tenantId: string, limit: number = 100): Promise<Customer[]> {
    const customers = await db(this.tableName)
      .where({ tenant_id: tenantId })
      .orderBy('created_at', 'desc')
      .limit(limit);
    return customers.map((c: any) => this.mapToCustomer(c));
  }

  /**
   * Create a new customer
   */
  async create(input: CreateCustomerInput): Promise<Customer> {
    // KISS: CUID statt UUID - konsistent mit auth.mojo
    const [customer] = await db(this.tableName)
      .insert({
        id: createId(), // KISS: CUID wird im Code generiert (konsistent mit anderen Tabellen)
        tenant_id: input.tenant_id,
        email: input.email,
        name: input.name,
        first_name: input.first_name,
        last_name: input.last_name,
        phone: input.phone,
        company: input.company,
        company_tax_id: input.company_tax_id,
        vat_number: input.vat_number,
        address_line1: input.address_line1,
        address_line2: input.address_line2,
        city: input.city,
        postal_code: input.postal_code,
        country: input.country,
        metadata: input.metadata ? JSON.stringify(input.metadata) : '{}',
      })
      .returning('*');

    return this.mapToCustomer(customer);
  }

  /**
   * Update customer
   */
  async update(customerId: string, input: UpdateCustomerInput): Promise<Customer | null> {
    const updateData: any = {
      updated_at: new Date(),
    };

    if (input.email) updateData.email = input.email;
    if (input.name !== undefined) updateData.name = input.name;
    if (input.first_name !== undefined) updateData.first_name = input.first_name;
    if (input.last_name !== undefined) updateData.last_name = input.last_name;
    if (input.phone !== undefined) updateData.phone = input.phone;
    if (input.company !== undefined) updateData.company = input.company;
    if (input.company_tax_id !== undefined) updateData.company_tax_id = input.company_tax_id;
    if (input.vat_number !== undefined) updateData.vat_number = input.vat_number;
    if (input.address_line1 !== undefined) updateData.address_line1 = input.address_line1;
    if (input.address_line2 !== undefined) updateData.address_line2 = input.address_line2;
    if (input.city !== undefined) updateData.city = input.city;
    if (input.postal_code !== undefined) updateData.postal_code = input.postal_code;
    if (input.country !== undefined) updateData.country = input.country;
    if (input.metadata) updateData.metadata = JSON.stringify(input.metadata);

    const [customer] = await db(this.tableName)
      .where({ id: customerId })
      .update(updateData)
      .returning('*');

    if (!customer) {
      return null;
    }

    return this.mapToCustomer(customer);
  }

  /**
   * Map database row to Customer interface
   */
  private mapToCustomer(row: any): Customer {
    return {
      id: row.id,
      tenant_id: row.tenant_id,
      email: row.email,
      name: row.name,
      first_name: row.first_name,
      last_name: row.last_name,
      phone: row.phone,
      company: row.company,
      company_tax_id: row.company_tax_id,
      vat_number: row.vat_number,
      address_line1: row.address_line1,
      address_line2: row.address_line2,
      city: row.city,
      postal_code: row.postal_code,
      country: row.country,
      metadata: parseMetadata(row.metadata),
      anonymized: row.anonymized || false,
      anonymized_at: row.anonymized_at ? new Date(row.anonymized_at) : undefined,
      anonymization_reason: row.anonymization_reason,
      anonymization_request_id: row.anonymization_request_id,
      created_at: new Date(row.created_at),
      updated_at: new Date(row.updated_at),
    };
  }
}

export const customerRepository = new CustomerRepository();
