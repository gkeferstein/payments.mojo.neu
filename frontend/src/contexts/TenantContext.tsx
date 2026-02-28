'use client';

/**
 * TenantContext - Clerk-First Version
 * 
 * KISS: Clerk Organizations sind die einzige Quelle der Wahrheit.
 * - activeTenant.id = clerk_org_id (org_xxx)
 * - Keine eigene Tenant-Tabelle mehr als Source of Truth
 * - Backend erstellt automatisch Tenant-Eintrag bei erstem API-Call
 */

import { createContext, useContext, useCallback, useState, useEffect, ReactNode } from 'react';
import { useAuth, useOrganization, useOrganizationList } from '@clerk/nextjs';
import { setTenantIdGetter, clearTenantIdGetter } from '../lib/api';

// ============================================================================
// Types
// ============================================================================

export interface Tenant {
  /** Clerk Organization ID (org_xxx) - Dies ist der primäre Identifikator */
  id: string;
  name: string;
  slug: string;
  imageUrl?: string;
  role: string;
  type: 'organization' | 'platform';
}

interface TenantContextType {
  /** Aktuell aktive Clerk Organization */
  activeTenant: Tenant | null;
  /** Alle Clerk Organizations des Users */
  tenants: Tenant[];
  /** Loading-Status (Clerk lädt noch) */
  isLoading: boolean;
  /** Wechsle zu einer anderen Organization */
  switchToTenant: (tenantId: string) => Promise<void>;
  /** Ist Platform-View aktiv? */
  isPlatformView: boolean;
  /** Wechsle zur Platform-View */
  switchToPlatform: () => void;
}

const TenantContext = createContext<TenantContextType | undefined>(undefined);

// ============================================================================
// Provider
// ============================================================================

export function TenantProvider({ children }: { children: ReactNode }) {
  const { isLoaded: authLoaded } = useAuth();
  const { organization, isLoaded: orgLoaded } = useOrganization();
  const { userMemberships, isLoaded: orgListLoaded, setActive } = useOrganizationList({
    userMemberships: { pageSize: 10 },
  });

  // KISS: Platform-View über localStorage (SSR-safe mit useState + useEffect)
  const [isPlatformView, setIsPlatformView] = useState(false);
  
  useEffect(() => {
    // Nur im Browser ausführen
    if (typeof window !== 'undefined') {
      setIsPlatformView(localStorage.getItem('mojo-platform-view') === 'true');
    }
  }, []);

  // Tenants = Clerk Organizations (direkt gemappt)
  const tenants: Tenant[] = (userMemberships?.data || []).map((membership) => ({
    id: membership.organization.id, // clerk_org_id ist der primäre Identifikator
    name: membership.organization.name,
    slug: membership.organization.slug || membership.organization.id,
    imageUrl: membership.organization.imageUrl,
    role: membership.role || 'member',
    type: 'organization' as const,
  }));

  // Aktiver Tenant = aktuelle Clerk Organization
  const activeTenant: Tenant | null = isPlatformView
    ? { id: 'platform', name: 'MOJO Platform', slug: 'platform', type: 'platform', role: 'admin' }
    : organization
      ? {
          id: organization.id, // clerk_org_id
          name: organization.name,
          slug: organization.slug || organization.id,
          imageUrl: organization.imageUrl,
          role: 'admin',
          type: 'organization',
        }
      : null;

  // Tenant wechseln = Clerk Organization wechseln
  const switchToTenant = useCallback(async (tenantId: string) => {
    if (!setActive) return;
    
    if (typeof window !== 'undefined') {
      localStorage.removeItem('mojo-platform-view');
      setIsPlatformView(false);
    }
    
    await setActive({ organization: tenantId });
  }, [setActive]);

  // Platform-View aktivieren
  const switchToPlatform = useCallback(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('mojo-platform-view', 'true');
      setIsPlatformView(true);
      window.location.reload();
    }
  }, []);

  // API Client: clerk_org_id als Tenant-ID setzen
  useEffect(() => {
    const getTenantId = () => {
      if (isPlatformView) return null;
      // WICHTIG: activeTenant.id ist jetzt clerk_org_id (org_xxx)
      return activeTenant?.id || null;
    };

    setTenantIdGetter(getTenantId);
    return () => clearTenantIdGetter();
  }, [activeTenant?.id, isPlatformView]);

  const isLoading = !authLoaded || !orgLoaded || !orgListLoaded;

  return (
    <TenantContext.Provider
      value={{
        activeTenant,
        tenants,
        isLoading,
        switchToTenant,
        isPlatformView,
        switchToPlatform,
      }}
    >
      {children}
    </TenantContext.Provider>
  );
}

// ============================================================================
// Hook
// ============================================================================

export function useTenant() {
  const context = useContext(TenantContext);
  if (context === undefined) {
    throw new Error('useTenant must be used within a TenantProvider');
  }
  return context;
}
