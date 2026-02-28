'use client';

/**
 * Header Component - KISS Version
 * Simple topbar without deep design system dependencies
 */

import { useAuth, useTenant } from '@/contexts/AppContext';
import { useCallback, useMemo } from 'react';
import { cn } from '@/lib/utils';
import { CreditCard } from 'lucide-react';
import { UserMenu } from './UserMenu';
import { TenantSwitcher } from './TenantSwitcher';
import { Skeleton } from '@/components/ui/skeleton';
import Link from 'next/link';
import type { Tenant, MojoUser } from '@/types';

const PLATFORM_ADMIN_ID = 'platform';

/** Branding Logo for Header - wie bei campus.mojo */
// Removed unused PaymentsMojoHeaderLogo function

export function HeaderSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn('flex w-full items-center gap-2 px-4', className)}>
      <Skeleton className="h-8 w-8 rounded-lg" />
      <Skeleton className="h-4 w-28" />
      <div className="flex-1" />
      <Skeleton className="h-8 w-28" />
      <Skeleton className="h-8 w-8 rounded-full" />
    </div>
  );
}

export function Header() {
  const { user, logout, isLoading: authLoading } = useAuth();
  const { 
    activeTenant, 
    tenants: contextTenants,
    switchToPlatform, 
    switchToTenant, 
    isLoading: tenantLoading,
    isPlatformView
  } = useTenant();

  const isPlatformAdmin = user?.is_platform_admin === true;

  const handleLogout = useCallback(async () => {
    await logout();
  }, [logout]);

  // Map auth user to MojoUser format
  const mojoUser: MojoUser | null = useMemo(() => {
    if (!user) return null;
    const displayName = (user.first_name || user.last_name)
      ? `${user.first_name || ''} ${user.last_name || ''}`.trim()
      : user.name || user.email || 'User';
    return {
      id: user.user_id || user.tenant_id || 'user-1',
      name: displayName,
      email: user.email || '',
      imageUrl: user.image_url || undefined,
    };
  }, [user]);

  // Map tenants - Platform Admins sehen IMMER die Platform-View-Option
  const mojoTenants: Tenant[] = useMemo(() => {
    const organizationTenants = contextTenants
      .filter((t) => t.type === 'organization' || t.type === 'platform')
      .map((t) => {
        // Remove emoji from tenant names if they exist
        const cleanName = t.name.replace(/^🛡️\s*/, '');
        return {
          id: t.id,
          name: t.type === 'platform' ? 'Platform Admin' : cleanName,
          slug: t.slug,
          type: 'organization' as const,
          role: t.type === 'platform' ? 'admin' : (t.role === 'owner' ? 'Owner' : t.role === 'admin' ? 'Admin' : 'Member'),
        };
      });
    
    // Platform Admins sehen IMMER die Platform-View-Option, auch wenn sie nur eine Organization haben
    if (isPlatformAdmin && !organizationTenants.some(t => t.id === PLATFORM_ADMIN_ID)) {
      organizationTenants.unshift({
        id: PLATFORM_ADMIN_ID,
        name: 'Platform Admin', // Emoji entfernt - wird nur einmal angezeigt
        slug: 'platform',
        type: 'organization' as const,
        role: 'admin',
      });
    }
    
    return organizationTenants;
  }, [contextTenants, isPlatformAdmin]);

  // Current tenant
  const currentTenant: Tenant | null = useMemo(() => {
    if (isPlatformView && isPlatformAdmin) {
      return {
        id: PLATFORM_ADMIN_ID,
        name: 'Platform Admin', // Emoji entfernt - wird nur im Dropdown gezeigt
        slug: 'platform',
        type: 'organization' as const,
        role: 'admin',
      };
    }
    
    if (!activeTenant) return null;
    
    // Remove emoji from tenant name if it exists
    const cleanName = activeTenant.name.replace(/^🛡️\s*/, '');
    
    return {
      id: activeTenant.id,
      name: cleanName,
      slug: activeTenant.slug,
      type: activeTenant.type === 'platform' ? 'organization' as const : activeTenant.type,
      role: activeTenant.type === 'platform' ? 'Platform Admin' : (activeTenant.role === 'owner' ? 'Owner' : activeTenant.role === 'admin' ? 'Admin' : 'Member'),
    };
  }, [activeTenant, isPlatformView, isPlatformAdmin]);

  // Handle tenant switching
  const handleTenantChange = useCallback(async (tenant: Tenant) => {
    try {
      if (tenant.id === PLATFORM_ADMIN_ID) {
        await switchToPlatform();
        return;
      }
      await switchToTenant(tenant.id);
    } catch (error) {
      if (process.env.NODE_ENV === 'development') {
        console.error('[Header] Tenant switch failed:', error);
      }
    }
  }, [switchToPlatform, switchToTenant]);

  // Platform Admins sehen IMMER den Tenant Switcher (auch wenn nur eine Organization)
  const hasMultipleTenants = mojoTenants.length > 1;
  const showTenantSwitcher = (hasMultipleTenants || isPlatformAdmin) && currentTenant;
  const isLoading = authLoading || tenantLoading;

  if (isLoading) {
    return <HeaderSkeleton />;
  }

  if (!mojoUser) {
    return (
      <div className="flex w-full items-center px-4">
        {/* Empty header when no user - Logo ist in der Sidebar */}
      </div>
    );
  }

  return (
    <div className="flex w-full items-center gap-2 px-4">
      {/* Spacer - Logo ist in der Sidebar */}
      <div className="flex-1" />

      {/* Right: Tenant Switcher + User Menu */}
      <div className="flex items-center gap-1">
        {showTenantSwitcher && currentTenant && (
          <TenantSwitcher
            currentTenant={currentTenant}
            tenants={mojoTenants}
            onTenantChange={handleTenantChange}
          />
        )}
        <UserMenu
          user={mojoUser}
          onLogout={handleLogout}
        />
      </div>
    </div>
  );
}
