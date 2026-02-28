/**
 * Auth Controller
 * Handles authentication endpoints for frontend
 * 
 * MIGRATION: Now uses auth.mojo for authentication instead of direct Clerk.
 * The response format is kept backwards-compatible for the frontend.
 */

import { Request, Response } from 'express';
import { logger } from '../../../infrastructure/logging/logger';
import { AuthUser, AuthTenant } from '../../../infrastructure/auth/auth-api.client';

export class AuthController {
  /**
   * GET /api/v1/auth/me
   * Get current user information (requires authentication via auth.mojo)
   */
  async getMe(req: Request, res: Response): Promise<void> {
    try {
      const authType = (req as any).authType;
      
      // Debug: Log which auth type we're using
      logger.debug('getMe called', {
        authType,
        hasUser: !!(req as any).user,
        userId: (req as any).user?.id,
        path: req.path,
        method: req.method,
      });

      // Mock Auth (development only) - same format as auth.mojo
      if (authType === 'dev_mock') {
        const user: AuthUser = (req as any).user;
        const activeTenant: AuthTenant | null = (req as any).activeTenant;
        const tenants: AuthTenant[] = (req as any).tenants || [];
        const isPlatformAdmin = (req as any).isPlatformAdmin || false;

        if (user) {
          // Get org ID from active tenant
          const orgId = activeTenant?.clerkOrgId || null;
          
          res.status(200).json({
            success: true,
            data: {
              auth_type: 'dev_mock',
              role: isPlatformAdmin ? 'platform_admin' : 'tenant_admin',
              tenant_id: activeTenant?.id || null,
              is_platform_admin: isPlatformAdmin,
              // Backwards compatibility: keep clerk_id for frontend
              clerk_id: user.clerkUserId,
              clerk_user_id: user.clerkUserId,
              clerk_org_id: orgId,
              // New format: user_id
              user_id: user.id,
              email: user.email || '',
              name: user.firstName && user.lastName 
                ? `${user.firstName} ${user.lastName}` 
                : user.firstName || user.lastName || 'User',
              first_name: user.firstName,
              last_name: user.lastName,
              full_name: user.firstName && user.lastName 
                ? `${user.firstName} ${user.lastName}` 
                : user.firstName || user.lastName || null,
              image_url: user.avatarUrl,
              // Additional tenant info
              tenants: tenants.map(t => ({
                id: t.id,
                name: t.name,
                slug: t.slug,
                role: t.role,
                isPersonal: t.isPersonal,
              })),
              active_tenant: activeTenant ? {
                id: activeTenant.id,
                name: activeTenant.name,
                slug: activeTenant.slug,
                role: activeTenant.role,
                isPersonal: activeTenant.isPersonal,
              } : null,
            },
          });
          return;
        }
      }

      // auth.mojo authentication (new central auth)
      if (authType === 'auth_mojo') {
        const user: AuthUser = (req as any).user;
        const activeTenant: AuthTenant | null = (req as any).activeTenant;
        const tenants: AuthTenant[] = (req as any).tenants || [];
        const isPlatformAdmin = (req as any).isPlatformAdmin || false; // Explizite Flag von auth.mojo

        if (user) {
          // Get org ID from active tenant
          const orgId = activeTenant?.clerkOrgId || null;
          
          // Debug: Log user data from auth.mojo
          logger.debug('User data from auth.mojo', {
            userId: user.id,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
            hasFirstName: !!user.firstName,
            hasLastName: !!user.lastName,
          });
          
          // Build name - prefer full name, fallback to first or last, then email prefix, then 'User'
          const fullName = user.firstName && user.lastName 
            ? `${user.firstName} ${user.lastName}` 
            : null;
          const singleName = user.firstName || user.lastName;
          const emailPrefix = user.email?.split('@')[0];
          const displayName = fullName || singleName || emailPrefix || 'User';
          
          res.status(200).json({
            success: true,
            data: {
              auth_type: 'auth_mojo',
              role: isPlatformAdmin ? 'platform_admin' : 'tenant_admin',
              tenant_id: activeTenant?.id || null,
              is_platform_admin: isPlatformAdmin, // Explizite Flag, keine Heuristik mehr
              // Backwards compatibility: keep clerk_id for frontend
              clerk_id: user.clerkUserId,
              clerk_user_id: user.clerkUserId,
              clerk_org_id: orgId,
              // New format: user_id
              user_id: user.id,
              email: user.email || '',
              name: displayName,
              first_name: user.firstName,
              last_name: user.lastName,
              full_name: fullName,
              image_url: user.avatarUrl,
              // Additional tenant info
              tenants: tenants.map(t => ({
                id: t.id,
                name: t.name,
                slug: t.slug,
                role: t.role,
                isPersonal: t.isPersonal,
              })),
              active_tenant: activeTenant ? {
                id: activeTenant.id,
                name: activeTenant.name,
                slug: activeTenant.slug,
                role: activeTenant.role,
                isPersonal: activeTenant.isPersonal,
              } : null,
            },
          });
          return;
        }
      }


      // Clerk JWT authentication
      if (authType === 'clerk') {
        const user: any = (req as any).user;
        const activeTenant: any = (req as any).activeTenant;
        const tenants: any[] = (req as any).tenants || [];
        const isPlatformAdmin = (req as any).isPlatformAdmin || false;

        // Debug: Log user data to see what we're getting
        logger.debug('Clerk auth - user data from middleware', {
          userId: user?.id,
          clerkUserId: user?.clerkUserId,
          email: user?.email,
          firstName: user?.firstName,
          lastName: user?.lastName,
          avatarUrl: user?.avatarUrl,
          hasFirstName: !!user?.firstName,
          hasLastName: !!user?.lastName,
          hasEmail: !!user?.email,
          userObjectKeys: user ? Object.keys(user) : [],
          userObject: JSON.stringify(user),
        });

        if (user) {
          // Get org ID from active tenant
          const orgId = activeTenant?.clerkOrgId || activeTenant?.clerkOrgId || null;
          
          // CRITICAL: Ensure we have the actual values from the user object
          // If they're missing, they might have been lost in transit
          const userEmail = user.email || (user as any).email || '';
          const userFirstName = user.firstName || (user as any).firstName || null;
          const userLastName = user.lastName || (user as any).lastName || null;
          const userAvatarUrl = user.avatarUrl || (user as any).avatarUrl || null;
          
          logger.info('Controller: User data extracted', {
            hasEmail: !!userEmail,
            hasFirstName: !!userFirstName,
            hasLastName: !!userLastName,
            email: userEmail,
            firstName: userFirstName,
            lastName: userLastName,
            userKeys: Object.keys(user),
          });
          
          const responseData = {
            auth_type: 'clerk',
            role: isPlatformAdmin ? 'platform_admin' : (activeTenant?.role || 'member'),
            tenant_id: activeTenant?.id || null,
            is_platform_admin: isPlatformAdmin,
            // Backwards compatibility: keep clerk_id for frontend
            clerk_id: user.clerkUserId || user.id,
            clerk_user_id: user.clerkUserId || user.id,
            clerk_org_id: orgId,
            // New format: user_id
            user_id: user.id || user.clerkUserId,
            email: userEmail,
            name: userFirstName && userLastName 
              ? `${userFirstName} ${userLastName}` 
              : userFirstName || userLastName || 'User',
            first_name: userFirstName,
            last_name: userLastName,
            full_name: userFirstName && userLastName 
              ? `${userFirstName} ${userLastName}` 
              : userFirstName || userLastName || null,
            image_url: userAvatarUrl,
            // Additional tenant info
            tenants: tenants.map(t => ({
              id: t.id,
              name: t.name,
              slug: t.slug,
              role: t.role,
              isPersonal: t.isPersonal,
            })),
            active_tenant: activeTenant ? {
              id: activeTenant.id,
              name: activeTenant.name,
              slug: activeTenant.slug,
              role: activeTenant.role,
              isPersonal: activeTenant.isPersonal,
            } : null,
            entitlements: [],
          };
          
          // Debug: Log what we're sending to frontend
          logger.info('Sending response to frontend', {
            email: responseData.email,
            firstName: responseData.first_name,
            lastName: responseData.last_name,
            hasFirstName: !!responseData.first_name,
            hasLastName: !!responseData.last_name,
            hasEmail: !!responseData.email,
          });
          
          res.status(200).json({
            success: true,
            data: responseData,
          });
          return;
        }
      }

      // API key authentication
      if (authType === 'api_key') {
        const apiKeyInfo = (req as any).apiKeyInfo;
        const tenantId = (req as any).tenantId;
        
        if (apiKeyInfo) {
          res.status(200).json({
            success: true,
            data: {
              auth_type: 'api_key',
              role: 'api_key',
              tenant_id: tenantId,
              is_platform_admin: false,
              api_key_id: apiKeyInfo.id,
              api_key_name: apiKeyInfo.name,
              email: '',
              name: apiKeyInfo.name || 'API Key',
            },
          });
          return;
        }
      }

      // Not authenticated or invalid auth type
      res.status(401).json({
        success: false,
        error: {
          message: 'Not authenticated. Authentication required.',
          code: 'UNAUTHORIZED',
        },
      });
    } catch (error: any) {
      logger.error('Error getting user info', {
        error: error.message,
        stack: error.stack,
      });

      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to get user information',
          code: 'INTERNAL_ERROR',
        },
      });
    }
  }
}

export const authController = new AuthController();
