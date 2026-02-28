/**
 * Customer Service
 * Business logic layer for customer operations
 */

import {
  customerRepository,
  Customer,
  CreateCustomerInput,
  UpdateCustomerInput,
} from '../repositories';
import { logger } from '../../../infrastructure/logging/logger';
import { InvoiceCustomerSnapshot } from '../../invoice/models';
import {
  ValidationError,
  BusinessLogicError,
  ErrorCode,
  getUserMessage,
} from '../../../infrastructure/errors';

export class CustomerService {
  /**
   * Find customer by ID (with optional tenant isolation)
   */
  async getCustomerById(id: string, tenantId?: string): Promise<Customer | null> {
    return await customerRepository.findById(id, tenantId);
  }

  /**
   * Find customer by email (legacy - without tenant isolation)
   */
  async getCustomerByEmail(email: string): Promise<Customer | null> {
    return await customerRepository.findByEmail(email);
  }

  /**
   * Find customer by email and tenant (tenant-isolated)
   */
  async getCustomerByEmailAndTenant(email: string, tenantId: string): Promise<Customer | null> {
    return await customerRepository.findByEmailAndTenant(email, tenantId);
  }

  /**
   * Get all customers for a tenant
   */
  async getCustomersByTenant(tenantId: string, limit: number = 100): Promise<Customer[]> {
    return await customerRepository.findByTenant(tenantId, limit);
  }

  /**
   * Create or update customer (legacy - without tenant isolation)
   * If customer exists (by email), update it with new data
   * Otherwise, create a new customer
   */
  async createOrUpdateCustomer(input: CreateCustomerInput): Promise<Customer> {
    if (!input.email) {
      throw new ValidationError(
        ErrorCode.CUSTOMER_EMAIL_REQUIRED,
        'Email is required to create or update customer',
        getUserMessage(ErrorCode.CUSTOMER_EMAIL_REQUIRED)
      );
    }

    // Try to find existing customer by email
    const existingCustomer = await customerRepository.findByEmail(input.email);

    if (existingCustomer) {
      // Update existing customer
      logger.info('Updating existing customer', {
        customerId: existingCustomer.id,
        email: input.email,
      });

      const updateInput: UpdateCustomerInput = {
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
        metadata: input.metadata,
      };

      // Only update fields that are provided
      Object.keys(updateInput).forEach((key) => {
        if ((updateInput as any)[key] === undefined) {
          delete (updateInput as any)[key];
        }
      });

      const updatedCustomer = await customerRepository.update(existingCustomer.id, updateInput);

      if (!updatedCustomer) {
        throw new BusinessLogicError(
          ErrorCode.CUSTOMER_UPDATE_FAILED,
          'Failed to update customer',
          getUserMessage(ErrorCode.CUSTOMER_UPDATE_FAILED),
          { customerId: existingCustomer.id, email: input.email }
        );
      }

      return updatedCustomer;
    } else {
      // Create new customer
      logger.info('Creating new customer', {
        email: input.email,
      });

      return await customerRepository.create(input);
    }
  }

  /**
   * Create or update customer for a specific tenant (tenant-isolated)
   * Uses (tenant_id, email) as unique identifier
   * If customer exists, update with new data. Otherwise, create new customer.
   */
  async createOrUpdateCustomerForTenant(
    input: CreateCustomerInput,
    tenantId: string
  ): Promise<Customer> {
    if (!input.email) {
      throw new ValidationError(
        ErrorCode.CUSTOMER_EMAIL_REQUIRED,
        'Email is required to create or update customer',
        getUserMessage(ErrorCode.CUSTOMER_EMAIL_REQUIRED)
      );
    }

    // Try to find existing customer by email AND tenant
    const existingCustomer = await customerRepository.findByEmailAndTenant(input.email, tenantId);

    if (existingCustomer) {
      // Update existing customer
      logger.info('Updating existing customer for tenant', {
        customerId: existingCustomer.id,
        email: input.email,
        tenantId,
      });

      const updateInput: UpdateCustomerInput = {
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
        metadata: input.metadata,
      };

      // Only update fields that are provided (non-undefined)
      Object.keys(updateInput).forEach((key) => {
        if ((updateInput as any)[key] === undefined) {
          delete (updateInput as any)[key];
        }
      });

      const updatedCustomer = await customerRepository.update(existingCustomer.id, updateInput);

      if (!updatedCustomer) {
        throw new BusinessLogicError(
          ErrorCode.CUSTOMER_UPDATE_FAILED,
          'Failed to update customer',
          getUserMessage(ErrorCode.CUSTOMER_UPDATE_FAILED),
          { customerId: existingCustomer.id, email: input.email, tenantId }
        );
      }

      return updatedCustomer;
    } else {
      // Create new customer with tenant_id
      logger.info('Creating new customer for tenant', {
        email: input.email,
        tenantId,
      });

      return await customerRepository.create({
        ...input,
        tenant_id: tenantId,
      });
    }
  }

  /**
   * Convert Customer to InvoiceCustomerSnapshot
   */
  customerToSnapshot(customer: Customer): InvoiceCustomerSnapshot {
    return {
      id: customer.id,
      email: customer.email,
      name: customer.name,
      first_name: customer.first_name,
      last_name: customer.last_name,
      company: customer.company,
      company_tax_id: customer.company_tax_id,
      vat_number: customer.vat_number,
      phone: customer.phone,
      address_line1: customer.address_line1,
      address_line2: customer.address_line2,
      city: customer.city,
      postal_code: customer.postal_code,
      country: customer.country,
      metadata: customer.metadata,
    };
  }

  /**
   * Create InvoiceCustomerSnapshot from input data
   * Used when customer data comes from order metadata
   */
  createSnapshotFromInput(input: {
    email?: string;
    name?: string;
    first_name?: string;
    last_name?: string;
    company?: string;
    company_tax_id?: string;
    vat_number?: string;
    phone?: string;
    address_line1?: string;
    address_line2?: string;
    city?: string;
    postal_code?: string;
    country?: string;
    metadata?: Record<string, any>;
  }): InvoiceCustomerSnapshot {
    return {
      email: input.email,
      name: input.name,
      first_name: input.first_name,
      last_name: input.last_name,
      company: input.company,
      company_tax_id: input.company_tax_id,
      vat_number: input.vat_number,
      phone: input.phone,
      address_line1: input.address_line1,
      address_line2: input.address_line2,
      city: input.city,
      postal_code: input.postal_code,
      country: input.country,
      metadata: input.metadata,
    };
  }
}

export const customerService = new CustomerService();
