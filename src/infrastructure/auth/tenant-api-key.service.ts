/**
 * Tenant API Key Service
 * Handles validation and management of tenant API keys
 */

import crypto from 'crypto';
import {
  tenantApiKeyRepository,
  TenantApiKey,
} from '../../domains/tenant/repositories/tenant-api-key.repository';
import { tenantService } from '../../domains/tenant/services';
import { TenantStatus } from '../../domains/tenant/models';
import { logger } from '../logging/logger';
import { NotFoundError, ErrorCode, getUserMessage } from '../errors';

export class TenantApiKeyService {
  /**
   * Validate tenant API key
   * Returns the tenant API key record if valid
   */
  async validate(plainKey: string): Promise<TenantApiKey | null> {
    if (!plainKey || !plainKey.startsWith('tk_')) {
      return null;
    }

    // Hash the provided key
    const keyHash = crypto.createHash('sha256').update(plainKey).digest('hex');

    // Find by hash
    const apiKey = await tenantApiKeyRepository.findByKeyHash(keyHash);
    if (!apiKey) {
      return null;
    }

    // Check if tenant is active
    const tenant = await tenantService.getTenantById(apiKey.tenant_id);
    if (!tenant || tenant.status !== TenantStatus.ACTIVE) {
      logger.warn('Tenant API key validation failed: tenant not active', {
        tenantId: apiKey.tenant_id,
        apiKeyId: apiKey.id,
      });
      return null;
    }

    // Update last used timestamp
    await tenantApiKeyRepository.updateLastUsed(apiKey.id).catch((err) => {
      logger.error('Failed to update last used timestamp', {
        apiKeyId: apiKey.id,
        error: err.message,
      });
    });

    return apiKey;
  }

  /**
   * Create a new tenant API key
   */
  async create(tenantId: string, name: string): Promise<{ key: string; record: TenantApiKey }> {
    // Verify tenant exists
    const tenant = await tenantService.getTenantById(tenantId);
    if (!tenant) {
      throw new NotFoundError(
        ErrorCode.TENANT_NOT_FOUND,
        `Tenant ${tenantId} not found`,
        getUserMessage(ErrorCode.TENANT_NOT_FOUND),
        { tenantId }
      );
    }

    return await tenantApiKeyRepository.create({
      tenant_id: tenantId,
      name,
    });
  }

  /**
   * Get all API keys for a tenant
   */
  async getByTenantId(tenantId: string): Promise<TenantApiKey[]> {
    return await tenantApiKeyRepository.findByTenantId(tenantId);
  }

  /**
   * Revoke a tenant API key
   */
  async revoke(keyId: string): Promise<void> {
    await tenantApiKeyRepository.revoke(keyId);
  }
}

export const tenantApiKeyService = new TenantApiKeyService();
