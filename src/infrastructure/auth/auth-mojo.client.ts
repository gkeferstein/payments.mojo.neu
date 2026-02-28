/**
 * @deprecated DEPRECATED - Use Clerk directly instead!
 * 
 * This file is deprecated and will be removed.
 * Backend now uses Clerk directly via unified-auth.middleware.ts.
 * 
 * DO NOT USE THIS FILE FOR NEW CODE.
 * 
 * auth.mojo Client (LEGACY)
 * HTTP Client for communicating with the central auth.mojo service.
 */

import { logger } from '../logging/logger';
import crypto from 'crypto';

// ================================
// Types (matching auth.mojo API)
// ================================

export interface AuthUser {
  id: string;
  clerkUserId: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  avatarUrl: string | null;
}

export interface AuthTenant {
  id: string;
  slug: string;
  name: string;
  clerkOrgId: string | null;
  isPersonal: boolean;
  role: 'owner' | 'admin' | 'member';
  status: 'active' | 'pending' | 'suspended';
}

export interface VerifyTokenResponse {
  valid: boolean;
  user: AuthUser | null;
  tenants: AuthTenant[];
  activeTenant: AuthTenant | null;
  isPlatformAdmin: boolean; // Explizite Platform Owner Flag
  registeredApps: string[]; // Welche MOJO Apps hat der User aktiviert
  entitlements: Entitlement[]; // Aktive Entitlements
  expiresAt: string | null;
  error?: string;
}

export interface Entitlement {
  id: string;
  userId: string;
  tenantId: string | null;
  type: EntitlementType;
  key: string;
  value: string | null;
  source: EntitlementSource;
  sourceRef: string | null;
  sourceService: string | null;
  validFrom: string;
  validUntil: string | null;
  revokedAt: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

export type EntitlementType = 'app_access' | 'feature_flag' | 'platform_role' | 'course_access';
export type EntitlementSource = 'membership' | 'subscription' | 'payment' | 'manual' | 'coupon' | 'webhook';

// ================================
// Error Codes (Synchronized with auth.mojo)
// ================================

export const AUTH_ERROR_CODES = {
  INVALID_TOKEN: 'INVALID_TOKEN',
  EXPIRED_TOKEN: 'EXPIRED_TOKEN',
  USER_NOT_FOUND: 'USER_NOT_FOUND',
  TENANT_NOT_FOUND: 'TENANT_NOT_FOUND',
  NO_TENANT_ACCESS: 'NO_TENANT_ACCESS',
  INVALID_REQUEST: 'INVALID_REQUEST',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
} as const;

export interface AuthSession {
  user: AuthUser;
  tenants: AuthTenant[];
  activeTenant: AuthTenant | null;
}

export interface SwitchTenantResponse {
  success: boolean;
  tenant: AuthTenant | null;
  error?: string;
}

// ================================
// Configuration
// ================================

const AUTH_API_URL = process.env.AUTH_API_URL || 'http://localhost:3010/api/v1';
const AUTH_INTERNAL_SECRET = process.env.AUTH_INTERNAL_SECRET || '';
const AUTH_TIMEOUT_MS = parseInt(process.env.AUTH_TIMEOUT_MS || '5000', 10);
const AUTH_RETRY_ATTEMPTS = parseInt(process.env.AUTH_RETRY_ATTEMPTS || '2', 10);

// ================================
// Simple in-memory cache for token verification
// ================================

interface CacheEntry {
  response: VerifyTokenResponse;
  expiresAt: number;
}

const tokenCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

function getCacheKey(token: string, tenantId?: string): string {
  // Hash the token to avoid storing sensitive data in cache keys
  const hash = crypto.createHash('sha256').update(token).digest('hex').substring(0, 16);
  return tenantId ? `${hash}:${tenantId}` : hash;
}

function getFromCache(key: string): VerifyTokenResponse | null {
  const entry = tokenCache.get(key);
  if (!entry) return null;
  
  if (Date.now() > entry.expiresAt) {
    tokenCache.delete(key);
    return null;
  }
  
  return entry.response;
}

function setInCache(key: string, response: VerifyTokenResponse): void {
  // Only cache valid responses
  if (!response.valid) return;
  
  tokenCache.set(key, {
    response,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
  
  // Cleanup old entries periodically
  if (tokenCache.size > 1000) {
    const now = Date.now();
    for (const [k, v] of tokenCache.entries()) {
      if (now > v.expiresAt) {
        tokenCache.delete(k);
      }
    }
  }
}

// ================================
// HTTP Client with retry logic
// ================================

async function fetchWithRetry(
  url: string,
  options: RequestInit,
  retries: number = AUTH_RETRY_ATTEMPTS
): Promise<Response> {
  let lastError: Error | null = null;
  
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), AUTH_TIMEOUT_MS);
      
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
      });
      
      clearTimeout(timeoutId);
      return response;
    } catch (error: any) {
      lastError = error;
      
      if (error.name === 'AbortError') {
        logger.warn('auth.mojo request timeout', {
          url,
          attempt: attempt + 1,
          maxRetries: retries,
        });
      } else {
        logger.warn('auth.mojo request failed', {
          url,
          attempt: attempt + 1,
          maxRetries: retries,
          error: error.message,
        });
      }
      
      // Don't retry on last attempt
      if (attempt < retries) {
        // Exponential backoff: 100ms, 200ms, 400ms...
        await new Promise(resolve => setTimeout(resolve, 100 * Math.pow(2, attempt)));
      }
    }
  }
  
  throw lastError || new Error('auth.mojo request failed after retries');
}

// ================================
// Auth Mojo Client
// ================================

class AuthMojoClient {
  private baseUrl: string;
  
  constructor() {
    this.baseUrl = AUTH_API_URL;
  }
  
  /**
   * Verify a JWT token with auth.mojo
   * Returns user info, tenants, and active tenant
   */
  async verifyToken(token: string, tenantId?: string): Promise<VerifyTokenResponse> {
    const cacheKey = getCacheKey(token, tenantId);
    
    // Check cache first
    const cached = getFromCache(cacheKey);
    if (cached) {
      logger.debug('auth.mojo token cache hit');
      return cached;
    }
    
    try {
      const url = `${this.baseUrl}/auth/verify`;
      const requestBody = {
        token,
        tenantId,
      };
      
      logger.debug('Verifying token with auth.mojo', {
        url,
        hasToken: !!token,
        tokenLength: token?.length || 0,
        tenantId,
      });
      
      const response = await fetchWithRetry(
        url,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(requestBody),
        }
      );
      
      if (!response.ok) {
        const errorText = await response.text();
        logger.error('auth.mojo verifyToken returned non-OK status', {
          status: response.status,
          statusText: response.statusText,
          error: errorText,
          url,
        });
        
        return {
          valid: false,
          user: null,
          tenants: [],
          activeTenant: null,
          isPlatformAdmin: false,
          registeredApps: [],
          entitlements: [],
          expiresAt: null,
          error: response.status === 401 ? AUTH_ERROR_CODES.INVALID_TOKEN : AUTH_ERROR_CODES.SERVICE_UNAVAILABLE,
        };
      }
      
      const result = await response.json() as VerifyTokenResponse;
      
      logger.debug('Token verification result', {
        valid: result.valid,
        hasUser: !!result.user,
        userId: result.user?.id,
        error: result.error,
      });
      
      // Cache successful verifications
      if (result.valid) {
        setInCache(cacheKey, result);
      }
      
      return result;
    } catch (error: any) {
      logger.error('auth.mojo verifyToken failed', {
        error: error.message,
        baseUrl: this.baseUrl,
      });
      
      return {
        valid: false,
        user: null,
        tenants: [],
        activeTenant: null,
        expiresAt: null,
        isPlatformAdmin: false,
        registeredApps: [],
        entitlements: [],
        error: AUTH_ERROR_CODES.SERVICE_UNAVAILABLE,
      };
    }
  }
  
  /**
   * Get current session info
   */
  async getSession(authHeader: string): Promise<AuthSession | null> {
    try {
      const response = await fetchWithRetry(
        `${this.baseUrl}/auth/session`,
        {
          method: 'GET',
          headers: {
            'Authorization': authHeader,
          },
        }
      );
      
      if (!response.ok) {
        return null;
      }
      
      return await response.json() as AuthSession | null;
    } catch (error: any) {
      logger.error('auth.mojo getSession failed', {
        error: error.message,
      });
      return null;
    }
  }
  
  /**
   * Get user's tenants
   */
  async getTenants(authHeader: string): Promise<AuthTenant[]> {
    try {
      const response = await fetchWithRetry(
        `${this.baseUrl}/auth/tenants`,
        {
          method: 'GET',
          headers: {
            'Authorization': authHeader,
          },
        }
      );
      
      if (!response.ok) {
        return [];
      }
      
      const result = await response.json() as { tenants?: AuthTenant[] };
      return result.tenants || [];
    } catch (error: any) {
      logger.error('auth.mojo getTenants failed', {
        error: error.message,
      });
      return [];
    }
  }
  
  /**
   * Switch active tenant
   */
  async switchTenant(authHeader: string, tenantId: string): Promise<SwitchTenantResponse> {
    try {
      const response = await fetchWithRetry(
        `${this.baseUrl}/auth/switch-tenant`,
        {
          method: 'POST',
          headers: {
            'Authorization': authHeader,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ tenantId }),
        }
      );
      
      return await response.json() as SwitchTenantResponse;
    } catch (error: any) {
      logger.error('auth.mojo switchTenant failed', {
        error: error.message,
      });
      return {
        success: false,
        tenant: null,
        error: 'AUTH_SERVICE_UNAVAILABLE',
      };
    }
  }
  
  /**
   * Internal API: Lookup user by clerkUserId or email
   * Requires AUTH_INTERNAL_SECRET
   */
  async lookupUser(params: { clerkUserId?: string; email?: string }): Promise<{
    found: boolean;
    user: AuthUser | null;
    tenants: AuthTenant[];
  }> {
    // Read secret at call time (for testing flexibility)
    const secret = process.env.AUTH_INTERNAL_SECRET || AUTH_INTERNAL_SECRET;
    if (!secret) {
      logger.warn('AUTH_INTERNAL_SECRET not configured');
      return { found: false, user: null, tenants: [] };
    }
    
    try {
      const response = await fetchWithRetry(
        `${this.baseUrl}/internal/users/lookup`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Internal-Token': secret,
          },
          body: JSON.stringify(params),
        }
      );
      
      if (!response.ok) {
        return { found: false, user: null, tenants: [] };
      }
      
      return await response.json() as { found: boolean; user: AuthUser | null; tenants: AuthTenant[] };
    } catch (error: any) {
      logger.error('auth.mojo lookupUser failed', {
        error: error.message,
      });
      return { found: false, user: null, tenants: [] };
    }
  }
  
  /**
   * Clear local cache (useful for testing or forced refresh)
   */
  clearCache(): void {
    tokenCache.clear();
  }
  
  /**
   * Check if auth.mojo service is available
   */
  async healthCheck(): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl.replace('/api/v1', '')}/health`, {
        method: 'GET',
      });
      return response.ok;
    } catch {
      return false;
    }
  }
}

// Export singleton instance
export const authMojoClient = new AuthMojoClient();

// Export class for testing
export { AuthMojoClient };

