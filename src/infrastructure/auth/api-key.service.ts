/**
 * API Key Service
 * Business logic for API key management
 */

import { db } from '../database/connection';
import { ApiKeyRepository } from './api-key.repository';
import { CreateApiKeyInput, ApiKey } from './api-key.interface';
import { auditLogService } from '../audit';

export class ApiKeyService {
  private repository: ApiKeyRepository;

  constructor() {
    this.repository = new ApiKeyRepository(db);
  }

  /**
   * Create a new API key
   * Returns the plain key (only shown once!)
   */
  async create(
    input: CreateApiKeyInput,
    auditInfo?: { actor?: string; ip?: string }
  ): Promise<{ apiKey: string; record: Omit<ApiKey, 'key_hash'> }> {
    const { apiKey, record } = await this.repository.create(input);

    // Audit log
    const changedBy = auditInfo?.actor || 'system';
    await auditLogService.log({
      entity_type: 'api_key',
      entity_id: record.id,
      action: 'create',
      changed_by: changedBy,
      change_reason: 'API key created',
      metadata: {
        name: record.name,
        channel: record.channel || null,
        ip: auditInfo?.ip,
      },
    });

    // Return without hash
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { key_hash: _key_hash, ...recordWithoutHash } = record;

    return {
      apiKey,
      record: recordWithoutHash,
    };
  }

  /**
   * Validate an API key
   */
  async validate(plainKey: string): Promise<ApiKey | null> {
    return this.repository.validate(plainKey);
  }

  /**
   * List all API keys (without hashes)
   */
  async list(): Promise<Omit<ApiKey, 'key_hash'>[]> {
    return this.repository.list();
  }

  /**
   * Deactivate an API key
   */
  async deactivate(id: string): Promise<void> {
    await this.repository.deactivate(id);
  }

  /**
   * Delete an API key
   */
  async delete(id: string, auditInfo?: { actor?: string; ip?: string }): Promise<void> {
    // Get API key info before deleting
    const keys = await this.list();
    const key = keys.find((k) => k.id === id);
    const keyName = key?.name || 'unknown';

    await this.repository.delete(id);

    // Audit log
    await auditLogService.log({
      entity_type: 'api_key',
      entity_id: id,
      action: 'delete',
      changed_by: auditInfo?.actor || 'system',
      change_reason: 'API key deleted',
      metadata: {
        name: keyName,
        ip: auditInfo?.ip,
      },
    });
  }
}
