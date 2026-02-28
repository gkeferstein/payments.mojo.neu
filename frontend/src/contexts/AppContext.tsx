'use client';

/**
 * AppContext - KISS Version
 * 
 * Minimal: Nur Clerk + TenantContext.
 * Kein auth/me, kein OnboardingContext (optional über React Query).
 * 
 * MOJO Standard: React Query für alle Daten, Clerk für Auth.
 */

import { ReactNode, useCallback, useLayoutEffect, useRef } from 'react';
import { useAuth as useClerkAuth, useUser, useClerk } from '@clerk/nextjs';
import { TenantProvider } from './TenantContext';
import { setTokenGetter, clearTokenGetter } from '../lib/api';

// ============================================================================
// Types
// ============================================================================

export interface User {
  user_id: string;
  email: string;
  name: string;
  first_name?: string;
  last_name?: string;
  image_url?: string;
  is_platform_admin: boolean;
  tenant_id?: string | null;
  api_key_id?: string;
}

export interface ActiveTenant {
  id: string;
  name: string;
  slug: string;
  type: 'platform' | 'organization' | 'personal';
  imageUrl?: string;
  role?: string;
}

// ============================================================================
// AppProvider - Minimal Provider Stack
// ============================================================================

export function AppProvider({ children }: { children: ReactNode }) {
  return (
    <TenantProvider>
      <AuthTokenSetup>
        {children}
      </AuthTokenSetup>
    </TenantProvider>
  );
}

/**
 * Sets up the global token getter for API calls
 */
function AuthTokenSetup({ children }: { children: ReactNode }) {
  const { getToken, isLoaded, isSignedIn } = useClerkAuth();
  const isTokenGetterSet = useRef(false);

  const tokenGetter = useCallback(async () => {
    try {
      // Only try to get token if Clerk is loaded and user is signed in
      if (!isLoaded || !isSignedIn) {
        return null;
      }
      const token = await getToken();
      return token;
    } catch (error) {
      console.warn('Failed to get token from Clerk:', error);
      return null;
    }
  }, [getToken, isLoaded, isSignedIn]);

  // Set token getter immediately on first render to avoid race conditions
  // This ensures the token getter is available before React Query starts queries
  if (!isTokenGetterSet.current) {
    setTokenGetter(tokenGetter);
    isTokenGetterSet.current = true;
  }

  // Update token getter when dependencies change
  useLayoutEffect(() => {
    setTokenGetter(tokenGetter);
  }, [tokenGetter]);

  // Clear on unmount
  useLayoutEffect(() => {
    return () => {
      clearTokenGetter();
      isTokenGetterSet.current = false;
    };
  }, []);

  return <>{children}</>;
}

// ============================================================================
// useAuth - Direct Clerk Hook
// ============================================================================

export function useAuth() {
  const { isLoaded, isSignedIn, getToken } = useClerkAuth();
  const { user: clerkUser } = useUser();
  const { signOut: clerkSignOut } = useClerk();

  // Convert Clerk user to our User format
  // Robust check for is_platform_admin: handles both boolean true and string "true"
  const getIsPlatformAdmin = (): boolean => {
    if (!clerkUser?.publicMetadata) return false;
    const metadata = clerkUser.publicMetadata as Record<string, unknown> | undefined;
    return metadata?.is_platform_admin === true || metadata?.is_platform_admin === 'true';
  };

  const user: User | null = clerkUser ? {
    user_id: clerkUser.id,
    email: clerkUser.emailAddresses[0]?.emailAddress || '',
    name: clerkUser.fullName || clerkUser.firstName || clerkUser.emailAddresses[0]?.emailAddress?.split('@')[0] || 'User',
    first_name: clerkUser.firstName || undefined,
    last_name: clerkUser.lastName || undefined,
    image_url: clerkUser.imageUrl || undefined,
    is_platform_admin: getIsPlatformAdmin(),
  } : null;

  const logout = useCallback(async () => {
    try {
      // KISS: Clerk signOut mit redirectUrl - sofortiger Redirect zu Landing
      await clerkSignOut({ redirectUrl: '/landing' });
    } catch {
      // Fallback: Hard redirect wenn Clerk-SignOut fehlschlägt
      if (typeof window !== 'undefined') {
        window.location.href = '/landing';
      }
    }
  }, [clerkSignOut]);

  return {
    user,
    isLoading: !isLoaded,
    isAuthenticated: isSignedIn || false,
    authLoaded: isLoaded,
    logout,
    getToken,
  };
}

// ============================================================================
// Re-exports
// ============================================================================

export { useTenant } from './TenantContext';
export type { Tenant } from './TenantContext';
