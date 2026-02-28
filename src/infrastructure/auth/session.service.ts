/**
 * Session Service
 * Manages user sessions for frontend authentication
 */

import { db } from '../database/connection';
import crypto from 'crypto';
import { logger } from '../logging/logger';
import { tenantApiKeyService } from './tenant-api-key.service';
import { ApiKeyService } from './api-key.service';

export interface Session {
  id: string;
  session_id: string;
  api_key_id: string;
  api_key_type: 'tenant' | 'platform';
  tenant_id?: string;
  role: 'tenant_admin' | 'platform_admin';
  ip_address?: string;
  user_agent?: string;
  metadata?: Record<string, any>;
  expires_at: Date;
  created_at: Date;
  updated_at: Date;
  last_used_at: Date;
}

export interface CreateSessionInput {
  apiKey: string; // Plain API key (tenant or platform)
  ip_address?: string;
  user_agent?: string;
  metadata?: Record<string, any>;
}

export interface SessionData {
  sessionId: string;
  apiKeyId: string;
  apiKeyType: 'tenant' | 'platform';
  tenantId?: string;
  role: 'tenant_admin' | 'platform_admin';
}

export class SessionService {
  private readonly SESSION_DURATION_MS = 24 * 60 * 60 * 1000; // 24 hours
  private readonly SESSION_ID_LENGTH = 64;

  /**
   * Generate a secure random session ID
   */
  private generateSessionId(): string {
    return crypto.randomBytes(this.SESSION_ID_LENGTH).toString('hex');
  }

  /**
   * Create a new session from an API key
   */
  async createSession(input: CreateSessionInput): Promise<SessionData> {
    const { apiKey, ip_address, user_agent, metadata } = input;

    // Determine if this is a tenant or platform API key
    const isTenantKey = apiKey.startsWith('tk_');
    let sessionData: SessionData;

    if (isTenantKey) {
      // Validate tenant API key
      const tenantApiKey = await tenantApiKeyService.validate(apiKey);
      if (!tenantApiKey) {
        throw new Error('Invalid tenant API key');
      }

      sessionData = {
        sessionId: this.generateSessionId(),
        apiKeyId: tenantApiKey.id,
        apiKeyType: 'tenant',
        tenantId: tenantApiKey.tenant_id,
        role: 'tenant_admin',
      };
    } else {
      // Validate platform API key
      const apiKeyServiceInstance = new ApiKeyService();
      const platformApiKey = await apiKeyServiceInstance.validate(apiKey);
      if (!platformApiKey) {
        throw new Error('Invalid platform API key');
      }

      sessionData = {
        sessionId: this.generateSessionId(),
        apiKeyId: platformApiKey.id,
        apiKeyType: 'platform',
        role: 'platform_admin',
      };
    }

    // Create session record
    const expiresAt = new Date(Date.now() + this.SESSION_DURATION_MS);
    await db('sessions').insert({
      session_id: sessionData.sessionId,
      api_key_id: sessionData.apiKeyId,
      api_key_type: sessionData.apiKeyType,
      tenant_id: sessionData.tenantId || null,
      role: sessionData.role,
      ip_address: ip_address || null,
      user_agent: user_agent || null,
      metadata: metadata || {},
      expires_at: expiresAt,
      last_used_at: new Date(),
    });

    logger.info('Session created', {
      sessionId: sessionData.sessionId,
      apiKeyType: sessionData.apiKeyType,
      tenantId: sessionData.tenantId,
      role: sessionData.role,
    });

    return sessionData;
  }

  /**
   * Get session by session ID
   */
  async getSession(sessionId: string): Promise<Session | null> {
    const session = await db('sessions')
      .where('session_id', sessionId)
      .where('expires_at', '>', new Date())
      .first();

    if (!session) {
      return null;
    }

    // Update last_used_at
    await db('sessions')
      .where('session_id', sessionId)
      .update({ last_used_at: new Date(), updated_at: new Date() });

    return this.mapToSession(session);
  }

  /**
   * Delete session by session ID
   */
  async deleteSession(sessionId: string): Promise<void> {
    await db('sessions').where('session_id', sessionId).del();
    logger.info('Session deleted', { sessionId });
  }

  /**
   * Delete all sessions for an API key
   */
  async deleteSessionsByApiKeyId(apiKeyId: string): Promise<void> {
    await db('sessions').where('api_key_id', apiKeyId).del();
    logger.info('Sessions deleted for API key', { apiKeyId });
  }

  /**
   * Clean up expired sessions
   */
  async cleanupExpiredSessions(): Promise<number> {
    const result = await db('sessions').where('expires_at', '<=', new Date()).del();

    if (result > 0) {
      logger.info('Expired sessions cleaned up', { count: result });
    }

    return result;
  }

  /**
   * Map database row to Session interface
   */
  private mapToSession(row: any): Session {
    return {
      id: row.id,
      session_id: row.session_id,
      api_key_id: row.api_key_id,
      api_key_type: row.api_key_type,
      tenant_id: row.tenant_id || undefined,
      role: row.role,
      ip_address: row.ip_address || undefined,
      user_agent: row.user_agent || undefined,
      metadata: row.metadata || {},
      expires_at: new Date(row.expires_at),
      created_at: new Date(row.created_at),
      updated_at: new Date(row.updated_at),
      last_used_at: new Date(row.last_used_at),
    };
  }
}

export const sessionService = new SessionService();
