/**
 * Tenant API Key Repository
 * Data access layer for tenant_api_keys table
 */

import { db } from '../../../infrastructure/database';
import { createId } from '../../../utils/id';
import crypto from 'crypto';

export interface TenantApiKey {
  id: string;
  tenant_id: string;
  name: string;
  key_hash: string;
  key_prefix: string;
  status: 'active' | 'revoked';
  last_used_at?: Date;
  created_at: Date;
  updated_at: Date;
  revoked_at?: Date;
}

export interface CreateTenantApiKeyInput {
  tenant_id: string;
  name: string;
}

export class TenantApiKeyRepository {
  private readonly tableName = 'tenant_api_keys';

  /**
   * Create a new tenant API key
   * Returns the plain key (only shown once) and the key record
   */
  async create(input: CreateTenantApiKeyInput): Promise<{ key: string; record: TenantApiKey }> {
    // Generate a secure random API key
    const plainKey = `tk_${crypto.randomBytes(32).toString('hex')}`;
    const keyHash = crypto.createHash('sha256').update(plainKey).digest('hex');
    const keyPrefix = plainKey.substring(0, 12); // First 12 chars for identification

    // KISS: CUID statt UUID - konsistent mit auth.mojo
    const [record] = await db(this.tableName)
      .insert({
        id: createId(), // KISS: CUID wird im Code generiert (konsistent mit anderen Tabellen)
        tenant_id: input.tenant_id,
        name: input.name,
        key_hash: keyHash,
        key_prefix: keyPrefix,
        status: 'active',
      })
      .returning('*');

    return {
      key: plainKey,
      record: this.mapToTenantApiKey(record),
    };
  }

  /**
   * Find tenant API key by hash
   */
  async findByKeyHash(keyHash: string): Promise<TenantApiKey | null> {
    const record = await db(this.tableName).where({ key_hash: keyHash, status: 'active' }).first();
    if (!record) {
      return null;
    }
    return this.mapToTenantApiKey(record);
  }

  /**
   * Find tenant API keys by tenant ID
   */
  async findByTenantId(tenantId: string): Promise<TenantApiKey[]> {
    const records = await db(this.tableName)
      .where({ tenant_id: tenantId })
      .orderBy('created_at', 'desc');
    return records.map((r) => this.mapToTenantApiKey(r));
  }

  /**
   * Update last used timestamp
   */
  async updateLastUsed(keyId: string): Promise<void> {
    await db(this.tableName)
      .where({ id: keyId })
      .update({ last_used_at: new Date(), updated_at: new Date() });
  }

  /**
   * Revoke tenant API key
   */
  async revoke(keyId: string): Promise<void> {
    await db(this.tableName).where({ id: keyId }).update({
      status: 'revoked',
      revoked_at: new Date(),
      updated_at: new Date(),
    });
  }

  /**
   * Map database row to TenantApiKey interface
   */
  private mapToTenantApiKey(row: any): TenantApiKey {
    return {
      id: row.id,
      tenant_id: row.tenant_id,
      name: row.name,
      key_hash: row.key_hash,
      key_prefix: row.key_prefix,
      status: row.status,
      last_used_at: row.last_used_at ? new Date(row.last_used_at) : undefined,
      created_at: new Date(row.created_at),
      updated_at: new Date(row.updated_at),
      revoked_at: row.revoked_at ? new Date(row.revoked_at) : undefined,
    };
  }
}

export const tenantApiKeyRepository = new TenantApiKeyRepository();
