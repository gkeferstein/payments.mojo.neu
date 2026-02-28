/**
 * Unified Authentication Middleware
 * 
 * Consolidates all authentication patterns into a single, configurable middleware.
 * Supports: JWT (via auth.mojo), API Keys, Service Keys, and Session Cookies.
 * 
 * @example
 * ```typescript
 * // Standard authentication (JWT or API Key)
 * router.get('/orders', auth(), ordersController.list);
 * 
 * // Optional authentication
 * router.get('/products', auth({ optional: true }), productsController.list);
 * 
 * // Service-to-service only
 * router.post('/internal/sync', auth({ serviceOnly: true }), syncController.sync);
 * 
 * // Require platform admin
 * router.get('/admin/tenants', auth({ requirePlatformAdmin: true }), tenantsController.list);
 * ```
 */

import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';
import { verifyToken } from '@clerk/backend';
import { ApiKeyService } from '../../infrastructure/auth/api-key.service';
import { tenantApiKeyService } from '../../infrastructure/auth/tenant-api-key.service';
import { sessionService } from '../../infrastructure/auth/session.service';
import { createClerkClient } from '@clerk/backend';
import { tenantRepository } from '../../domains/tenant/repositories';
import { logger } from '../../infrastructure/logging/logger';
import { Tenant as MojoTenant } from '@gkeferstein/tenant';

// ============================================================================
// Types
// ============================================================================

export interface AuthOptions {
  /** Allow requests without authentication (default: false) */
  optional?: boolean;
  /** Only accept service API keys (default: false) */
  serviceOnly?: boolean;
  /** Require platform admin role (default: false) */
  requirePlatformAdmin?: boolean;
  /** Require session cookie instead of Bearer token (default: false) */
  sessionBased?: boolean;
}

export interface AuthenticatedRequest extends Request {
  /** User info from auth.mojo or API key */
  user?: any;
  /** Type of authentication used */
  authType?: 'auth_mojo' | 'jwt' | 'api_key' | 'service' | 'session' | 'dev_mock' | 'clerk';
  /** User ID */
  userId?: string;
  /** Tenant ID (for multi-tenancy) */
  tenantId?: string | null;
  /** Tenant object */
  tenant?: MojoTenant;
  /** Is platform admin */
  isPlatformAdmin?: boolean;
  /** Is service-to-service request */
  isServiceRequest?: boolean;
  /** Service name for service requests */
  serviceName?: string;
  /** API key info */
  apiKeyInfo?: any;
  /** All tenants user has access to */
  tenants?: any[]; // Clerk organizations converted to tenant format
  /** Active tenant from Clerk organization */
  activeTenant?: any; // Clerk organization converted to tenant format
}

// ============================================================================
// Singleton Services
// ============================================================================

let apiKeyService: ApiKeyService | null = null;

function getApiKeyService(): ApiKeyService {
  if (!apiKeyService) {
    apiKeyService = new ApiKeyService();
  }
  return apiKeyService;
}

// ============================================================================
// Clerk API Data Cache
// Caches user data + organizations for 5 minutes to avoid 2 API calls per request
// ============================================================================

interface CachedClerkData {
  email: string;
  firstName: string | null;
  lastName: string | null;
  avatarUrl: string | null;
  isPlatformAdmin: boolean;
  organizations: any[];
}

const clerkCache = new Map<string, { data: CachedClerkData; expiresAt: number }>();
const CLERK_CACHE_TTL = 5 * 60 * 1000; // 5 minutes

function getCachedClerkData(userId: string): CachedClerkData | null {
  const cached = clerkCache.get(userId);
  if (cached && cached.expiresAt > Date.now()) return cached.data;
  if (cached) clerkCache.delete(userId); // Expired
  return null;
}

function setCachedClerkData(userId: string, data: CachedClerkData): void {
  // Prevent unbounded growth — evict oldest entries if cache gets too large
  if (clerkCache.size > 10000) {
    const oldest = clerkCache.keys().next().value;
    if (oldest) clerkCache.delete(oldest);
  }
  clerkCache.set(userId, { data, expiresAt: Date.now() + CLERK_CACHE_TTL });
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Extract Bearer token from Authorization header
 */
function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) return null;
  
  const token = authHeader.substring(7).trim();
  // Allow any token length (including mock tokens)
  return token || null;
}

// Removed isValidUUID - no longer needed as we support CUIDs directly (KISS approach)

/**
 * Check if token is a JWT
 */
function isJwtToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  
  try {
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString());
    return header.alg && header.typ === 'JWT';
  } catch {
    return false;
  }
}

/**
 * Convert auth tenant to MojoTenant format
 */
function toMojoTenant(tenant: any): MojoTenant {
  return {
    id: tenant.id,
    slug: tenant.slug,
    name: tenant.name,
    clerkOrgId: tenant.clerkOrgId ?? tenant.clerk_org_id ?? undefined,
    isPersonal: tenant.isPersonal ?? tenant.is_personal ?? false,
    status: tenant.status === 'active' ? 'active' : tenant.status === 'pending' ? 'pending' : 'suspended',
    createdAt: tenant.createdAt ?? tenant.created_at ?? new Date(),
    updatedAt: tenant.updatedAt ?? tenant.updated_at ?? new Date(),
  };
}

/**
 * Send authentication error
 */
function sendAuthError(
  res: Response,
  message: string,
  code: string = 'UNAUTHORIZED',
  statusCode: number = 401
): void {
  res.status(statusCode).json({
    success: false,
    error: { message, code },
  });
}

/**
 * Log authentication context
 */
function getLogContext(req: Request): Record<string, any> {
  return {
    ip: req.ip || req.socket.remoteAddress,
    userAgent: req.get('user-agent'),
    path: req.path,
    method: req.method,
  };
}

// ============================================================================
// Authentication Handlers
// ============================================================================

/**
 * Handle service API key authentication
 */
function handleServiceAuth(req: AuthenticatedRequest): boolean {
  const token = extractBearerToken(req);
  if (!token) return false;

  const serviceApiKey = process.env.SERVICE_API_KEY;
  if (!serviceApiKey) return false;

  // Use timing-safe comparison to prevent timing attacks
  try {
    const tokenBuf = Buffer.from(token);
    const keyBuf = Buffer.from(serviceApiKey);
    if (tokenBuf.length !== keyBuf.length || !crypto.timingSafeEqual(tokenBuf, keyBuf)) return false;
  } catch {
    return false;
  }

  req.isServiceRequest = true;
  req.serviceName = req.get('x-service-name') || 'external-service';
  req.authType = 'service';
  
  logger.debug('Service authenticated', { serviceName: req.serviceName, path: req.path });
  
  return true;
}

/**
 * Handle JWT authentication via Clerk directly (gemäß platform.mojo Rules)
 */
async function handleJwtAuth(req: AuthenticatedRequest): Promise<boolean> {
  const token = extractBearerToken(req);
  if (!token || !isJwtToken(token)) return false;
  
  const tenantHeader = (req.headers['x-tenant-id'] || req.headers['X-Tenant-Id']) as string | undefined;
  
  // Verify token directly via Clerk (gemäß platform.mojo Rules)
  const clerkSecretKey = process.env.CLERK_SECRET_KEY;
  if (!clerkSecretKey) {
    logger.error('CLERK_SECRET_KEY not configured');
    return false;
  }

  let clerkPayload;
  try {
    clerkPayload = await verifyToken(token, {
      secretKey: clerkSecretKey,
    });
  } catch (error: any) {
    logger.warn('Clerk token verification failed', { ...getLogContext(req), error: error.message });
    return false;
  }

  const clerkUserId = clerkPayload.sub as string;
  if (!clerkUserId) {
    logger.warn('Clerk token missing user ID', { ...getLogContext(req) });
    return false;
  }

  // Initialize Clerk client
  const clerk = createClerkClient({ secretKey: clerkSecretKey });

  // Get user data from Clerk API (with 5-minute cache to avoid 2 API calls per request)
  let email = (clerkPayload.email as string) || '';
  let firstName: string | null = null;
  let lastName: string | null = null;
  let avatarUrl: string | null = null;
  let isPlatformAdmin = false;
  let organizations: any[] = [];

  logger.debug('Clerk JWT payload parsed', {
    clerkUserId,
    hasEmail: !!email,
    hasIsPlatformAdminClaim: 'is_platform_admin' in clerkPayload,
    isPlatformAdminValue: clerkPayload.is_platform_admin,
    allClaims: Object.keys(clerkPayload),
  });

  // Check cache first — saves 2 Clerk API calls per request (major latency win)
  const cachedData = getCachedClerkData(clerkUserId);
  if (cachedData) {
    email = cachedData.email;
    firstName = cachedData.firstName;
    lastName = cachedData.lastName;
    avatarUrl = cachedData.avatarUrl;
    isPlatformAdmin = cachedData.isPlatformAdmin;
    organizations = cachedData.organizations;
    logger.debug('Clerk data loaded from cache', { clerkUserId });
  } else {
    // Fetch user data from Clerk API to get firstName, lastName, imageUrl, and is_platform_admin from publicMetadata
    try {
      const clerkUser = await clerk.users.getUser(clerkUserId);
      email = clerkUser.emailAddresses[0]?.emailAddress || email;
      firstName = clerkUser.firstName || null;
      lastName = clerkUser.lastName || null;
      avatarUrl = clerkUser.imageUrl || null;

      // WICHTIG: is_platform_admin direkt aus publicMetadata lesen (Quelle der Wahrheit)
      const publicMetadata = clerkUser.publicMetadata as Record<string, unknown> | undefined;
      isPlatformAdmin = publicMetadata?.is_platform_admin === true || publicMetadata?.is_platform_admin === 'true' || false;

      logger.debug('User data loaded from Clerk API (unified-auth)', {
        clerkUserId,
        hasEmail: !!email,
        isPlatformAdmin,
      });
    } catch (error: any) {
      logger.warn('Failed to load user data from Clerk API (unified-auth)', {
        ...getLogContext(req),
        clerkUserId,
        error: error.message,
      });
      // Fallback to token payload data if API call fails
      email = (clerkPayload.email as string) || email;
      firstName = (clerkPayload.firstName as string) || null;
      lastName = (clerkPayload.lastName as string) || null;
      avatarUrl = (clerkPayload.imageUrl as string) || null;
      isPlatformAdmin = (clerkPayload.is_platform_admin as boolean) || false;
    }

    // Get organizations from Clerk
    try {
      const orgList = await clerk.users.getOrganizationMembershipList({ userId: clerkUserId });
      organizations = orgList.data?.map((m: any) => m.organization) || [];
    } catch (error: any) {
      logger.warn('Failed to load organizations from Clerk', {
        ...getLogContext(req),
        clerkUserId,
        error: error.message,
      });
    }

    // Cache the data for subsequent requests (5-minute TTL)
    setCachedClerkData(clerkUserId, {
      email,
      firstName,
      lastName,
      avatarUrl,
      isPlatformAdmin,
      organizations,
    });
  }

  // Convert Clerk organizations to tenant format
  const tenants = organizations.map((org) => ({
    id: org.id,
    slug: org.slug || org.id,
    name: org.name || '',
    clerkOrgId: org.id,
    isPersonal: false,
    role: org.role || 'member',
    status: 'active' as const,
  }));

  // Find active tenant from header or use first org
  const activeTenant = tenantHeader
    ? tenants.find((t) => t.id === tenantHeader || t.clerkOrgId === tenantHeader)
    : tenants[0] || null;

  req.user = {
    id: clerkUserId, // Use Clerk User ID as ID
    clerkUserId: clerkUserId,
    email: email,
    firstName: firstName,
    lastName: lastName,
    avatarUrl: avatarUrl,
  };
  req.authType = 'clerk';
  req.userId = clerkUserId;
  req.isPlatformAdmin = isPlatformAdmin;
  req.tenants = tenants;
  req.activeTenant = activeTenant || undefined;
  
  // Resolve tenant - always use clerk_org_id as primary identifier
  if (req.activeTenant) {
    // clerk_org_id ist der primäre Identifikator
    req.tenantId = req.activeTenant.clerkOrgId || req.activeTenant.id;
    
    // Ensure tenant exists in DB (auto-create if needed)
    if (req.tenantId) {
      await resolveTenantFromHeader(req, req.tenantId);
    }
    
    if (req.user) {
      req.user.tenant_id = req.tenantId;
    }
  } else if (tenantHeader) {
    // Try to resolve tenant from header
    await resolveTenantFromHeader(req, tenantHeader);
    if (req.tenantId && req.user) {
      req.user.tenant_id = req.tenantId;
    }
  }
  
  return true;
}

/**
 * Handle API key authentication
 * Supports both platform API keys (ph_live_...) and tenant API keys (tk_...)
 */
async function handleApiKeyAuth(req: AuthenticatedRequest): Promise<boolean> {
  const token = extractBearerToken(req);
  if (!token) return false;
  
  // Check if this is a tenant API key (starts with tk_)
  if (token.startsWith('tk_')) {
    const tenantApiKey = await tenantApiKeyService.validate(token);
    
    if (!tenantApiKey) return false;
    
    req.apiKeyInfo = tenantApiKey;
    req.authType = 'api_key';
    req.tenantId = tenantApiKey.tenant_id; // Tenant API keys have tenant_id
    req.isPlatformAdmin = false; // Tenant API keys are not platform admin keys
    
    return true;
  }
  
  // Otherwise, treat as platform API key (ph_live_...)
  const service = getApiKeyService();
  const apiKey = await service.validate(token);
  
  if (!apiKey) return false;
  
  req.apiKeyInfo = apiKey;
  req.authType = 'api_key';
  // Platform-level API keys don't have tenant_id
  req.tenantId = null;
  req.isPlatformAdmin = true; // Platform API keys are platform admin keys
  
  return true;
}

/**
 * Handle session-based authentication
 */
async function handleSessionAuth(req: AuthenticatedRequest): Promise<boolean> {
  const sessionId = req.cookies?.session_id;
  if (!sessionId) return false;
  
  const session = await sessionService.getSession(sessionId);
  if (!session) return false;
  
  req.authType = 'session';
  req.tenantId = session.tenant_id;
  req.isPlatformAdmin = session.role === 'platform_admin';
  
  return true;
}

/**
 * Resolve tenant from header - Auto-creates tenant if clerk_org_id doesn't exist yet
 */
async function resolveTenantFromHeader(req: AuthenticatedRequest, tenantHeader: string): Promise<void> {
  try {
    if (tenantHeader.startsWith('org_')) {
      // Clerk Organization ID - this is the primary identifier
      let tenant = await tenantRepository.findByClerkOrgId(tenantHeader);
      
      // Auto-create tenant if it doesn't exist (KISS: first API call creates the tenant)
      if (!tenant && req.activeTenant) {
        logger.info('Auto-creating tenant for Clerk org', { 
          clerkOrgId: tenantHeader, 
          orgName: req.activeTenant.name 
        });
        
        tenant = await tenantRepository.create({
          name: req.activeTenant.name || `Organization ${tenantHeader.slice(-8)}`,
          clerk_org_id: tenantHeader,
          is_personal: false,
        });
        
        logger.info('Tenant auto-created', { 
          tenantId: tenant.id, 
          clerkOrgId: tenantHeader 
        });
      }
      
      if (tenant) {
        // WICHTIG: clerk_org_id als primäre ID verwenden
        req.tenantId = tenantHeader; // Use clerk_org_id, not internal ID
        req.tenant = toMojoTenant(tenant);
        if (req.user) {
          req.user.tenant_id = tenantHeader;
        }
      }
    } else {
      // Legacy: Internal tenant ID (CUID or UUID)
      req.tenantId = tenantHeader;
      const tenant = await tenantRepository.findById(tenantHeader);
      if (tenant) {
        req.tenant = toMojoTenant(tenant);
      }
      if (req.user) {
        req.user.tenant_id = tenantHeader;
      }
    }
  } catch (error: any) {
    logger.warn('Error resolving tenant from header', { error: error.message, tenantHeader });
  }
}

// ============================================================================
// Main Middleware Factory
// ============================================================================

/**
 * Unified authentication middleware factory
 */
export function auth(options: AuthOptions = {}): (req: Request, res: Response, next: NextFunction) => Promise<void> {
  const { optional = false, serviceOnly = false, requirePlatformAdmin = false, sessionBased = false } = options;
  
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const authReq = req as AuthenticatedRequest;
    
    try {
      // 1. Session-based auth (if required)
      if (sessionBased) {
        if (await handleSessionAuth(authReq)) {
          if (requirePlatformAdmin && !authReq.isPlatformAdmin) {
            return sendAuthError(res, 'Platform admin access required', 'FORBIDDEN', 403);
          }
          return next();
        }
        return sendAuthError(res, 'Invalid or expired session');
      }
      
      // 3. Service auth check
      if (handleServiceAuth(authReq)) {
        if (serviceOnly || !requirePlatformAdmin) {
          return next();
        }
        // Service can't be platform admin, so fail if required
        return sendAuthError(res, 'Platform admin access required', 'FORBIDDEN', 403);
      }
      
      // 4. If service-only required but wasn't service auth
      if (serviceOnly) {
        return sendAuthError(res, 'Service API key required');
      }
      
      // 5. Check if Authorization header exists
      const token = extractBearerToken(authReq);
      
      if (!token) {
        if (optional) {
          return next();
        }
        logger.warn('Missing Authorization header', getLogContext(req));
        return sendAuthError(res, 'Missing Authorization header');
      }
      
      // 6. Try JWT auth first
      if (await handleJwtAuth(authReq)) {
        if (requirePlatformAdmin && !authReq.isPlatformAdmin) {
          return sendAuthError(res, 'Platform admin access required', 'FORBIDDEN', 403);
        }
        return next();
      }
      
      // 7. Try API key auth
      if (await handleApiKeyAuth(authReq)) {
        // API keys can't be platform admin
        if (requirePlatformAdmin) {
          return sendAuthError(res, 'Platform admin access required', 'FORBIDDEN', 403);
        }
        return next();
      }
      
      // 8. All auth methods failed
      logger.warn('Authentication failed: Invalid credentials', getLogContext(req));
      return sendAuthError(res, 'Invalid or expired credentials');
      
    } catch (error: any) {
      logger.error('Authentication error', { ...getLogContext(req), error: error.message });
      return sendAuthError(res, 'Authentication error', 'INTERNAL_ERROR', 500);
    }
  };
}

// ============================================================================
// Convenience Exports (backwards compatibility)
// ============================================================================

/** Standard authentication (JWT or API Key) */
export const authenticate = auth();

/** API Key only authentication */
export const authenticateApiKey = auth();

/** Service-to-service authentication */
export const authenticateServiceApiKey = auth({ serviceOnly: true });

/** Combined API Key or Service Key authentication */
export const authenticateApiKeyOrService = auth();

/** Optional authentication */
export const optionalAuth = auth({ optional: true });

/** Session-based authentication */
export const authenticateSession = auth({ sessionBased: true });

/** Require platform admin */
export const requirePlatformAdmin = auth({ requirePlatformAdmin: true });

// Re-export types
export type { AuthenticatedRequest as AuthRequest };

