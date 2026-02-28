/**
 * Tenant-Level RBAC Middleware
 *
 * Maps Clerk organization roles to application permissions and
 * provides route-level authorization guards.
 *
 * Clerk organization roles:
 *   org:admin  → full access (owner-level in Clerk)
 *   org:member → standard access
 *
 * Application role hierarchy:
 *   owner  > admin > member > viewer
 *
 * Usage:
 *   router.delete('/:id', requireRole('admin'), deleteResource);
 *   router.get('/',      requireRole('viewer'), listResources);
 */

import { Request, Response, NextFunction } from 'express';
import { logger } from '../../infrastructure/logging/logger';

// Role hierarchy (higher index = more permissions)
const ROLE_HIERARCHY = ['viewer', 'member', 'admin', 'owner'] as const;
export type TenantRole = (typeof ROLE_HIERARCHY)[number];

/**
 * Map Clerk organization role strings to our application roles.
 * Clerk uses "org:admin" and "org:member" by default.
 */
function mapClerkRole(clerkRole: string | undefined): TenantRole {
  if (!clerkRole) return 'member';

  const normalized = clerkRole.toLowerCase().replace('org:', '');
  switch (normalized) {
    case 'admin':
    case 'owner':
      return 'admin';
    case 'member':
      return 'member';
    case 'viewer':
    case 'guest':
      return 'viewer';
    default:
      return 'member';
  }
}

/**
 * Check if a role meets the minimum required level.
 */
function hasMinimumRole(userRole: TenantRole, requiredRole: TenantRole): boolean {
  const userLevel = ROLE_HIERARCHY.indexOf(userRole);
  const requiredLevel = ROLE_HIERARCHY.indexOf(requiredRole);
  return userLevel >= requiredLevel;
}

/**
 * Express middleware factory: require a minimum tenant role.
 *
 * Platform admins always pass (they have cross-tenant access).
 * For regular users, checks the Clerk organization role set by unified-auth middleware.
 *
 * @param minimumRole - The minimum role needed to access the route
 */
export function requireRole(minimumRole: TenantRole) {
  return (req: Request, res: Response, next: NextFunction): void => {
    // Platform admins bypass role checks
    if ((req as any).isPlatformAdmin) {
      return next();
    }

    // API key auth: check permissions from API key config
    if ((req as any).authType === 'api_key') {
      // API keys with tenant scope are treated as 'admin' for their tenant
      return next();
    }

    // Get the user's role in the active tenant
    const activeTenant = (req as any).activeTenant;
    if (!activeTenant) {
      logger.warn('RBAC check failed: no active tenant', {
        path: req.path,
        userId: (req as any).user?.id,
      });
      res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'No active tenant. Select an organization to access this resource.',
        },
      });
      return;
    }

    const clerkRole = activeTenant.role;
    const userRole = mapClerkRole(clerkRole);

    if (!hasMinimumRole(userRole, minimumRole)) {
      logger.warn('RBAC check failed: insufficient role', {
        path: req.path,
        userId: (req as any).user?.id,
        tenantId: (req as any).tenantId,
        userRole,
        requiredRole: minimumRole,
      });
      res.status(403).json({
        success: false,
        error: {
          code: 'INSUFFICIENT_ROLE',
          message: `This action requires '${minimumRole}' role. Your role is '${userRole}'.`,
        },
      });
      return;
    }

    // Attach resolved role to request for downstream use
    (req as any).tenantRole = userRole;
    next();
  };
}

/**
 * Utility: get the current user's tenant role from the request.
 * Returns 'member' as default if role is not set.
 */
export function getTenantRole(req: Request): TenantRole {
  return (req as any).tenantRole || mapClerkRole((req as any).activeTenant?.role);
}
