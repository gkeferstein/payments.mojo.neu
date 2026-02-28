/**
 * Customer-Clerk Mapping Repository
 * Maps customers to Clerk user IDs for DSGVO integration with accounts.mojo
 */

import { db } from '../../../infrastructure/database';
import { createId } from '../../../utils/id';

export interface CustomerClerkMapping {
  id: string;
  customer_id: string;
  clerk_user_id: string;
  created_at: Date;
  updated_at: Date;
}

export class CustomerClerkMappingRepository {
  private readonly tableName = 'customer_clerk_mapping';

  /**
   * Find customer ID by Clerk user ID
   */
  async findCustomerIdByClerkUserId(clerkUserId: string): Promise<string | null> {
    const mapping = await db(this.tableName).where({ clerk_user_id: clerkUserId }).first();

    return mapping?.customer_id || null;
  }

  /**
   * Find Clerk user ID by customer ID
   */
  async findClerkUserIdByCustomerId(customerId: string): Promise<string | null> {
    const mapping = await db(this.tableName).where({ customer_id: customerId }).first();

    return mapping?.clerk_user_id || null;
  }

  /**
   * Create or update mapping
   */
  async upsert(customerId: string, clerkUserId: string): Promise<CustomerClerkMapping> {
    const existing = await db(this.tableName).where({ clerk_user_id: clerkUserId }).first();

    if (existing) {
      // Update existing mapping
      const [updated] = await db(this.tableName)
        .where({ id: existing.id })
        .update({
          customer_id: customerId,
          updated_at: new Date(),
        })
        .returning('*');

      return this.mapToMapping(updated);
    }

    // Create new mapping
    // KISS: CUID statt UUID - konsistent mit auth.mojo
    const [created] = await db(this.tableName)
      .insert({
        id: createId(), // KISS: CUID wird im Code generiert (konsistent mit anderen Tabellen)
        customer_id: customerId,
        clerk_user_id: clerkUserId,
      })
      .returning('*');

    return this.mapToMapping(created);
  }

  /**
   * Map database row to CustomerClerkMapping interface
   */
  private mapToMapping(row: any): CustomerClerkMapping {
    return {
      id: row.id,
      customer_id: row.customer_id,
      clerk_user_id: row.clerk_user_id,
      created_at: new Date(row.created_at),
      updated_at: new Date(row.updated_at),
    };
  }
}

export const customerClerkMappingRepository = new CustomerClerkMappingRepository();
