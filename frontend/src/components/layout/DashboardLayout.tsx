'use client';

/**
 * Dashboard Layout Component - KISS: Nur Layout-Rendering
 * 
 * Verantwortlichkeiten:
 * - Layout-Rendering (Shell, Sidebar, Header, Footer)
 * - Sidebar-State (LocalStorage)
 * - Mount-State (SSR-Sicherheit)
 * 
 * Guard-Logik ist in DashboardGuard konsolidiert (ein Guard statt drei).
 */

import { ReactNode, useState, useCallback, useEffect } from 'react';
import { Shell } from './Shell';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { Footer } from './Footer';
import { DashboardGuard } from '@/components/guards/DashboardGuard';
import { useDemoStatus } from '@/hooks/useTenantData';
import { DemoModeBanner } from '@/components/ui/demo-mode-banner';

interface DashboardLayoutProps {
  children: ReactNode;
}

const SIDEBAR_COLLAPSED_KEY = 'mojo-sidebar-collapsed';

function DemoBannerWrapper() {
  const { demoOrderCount, demoCustomerCount, tenantStatus, hasStripeAccount, isLoading } = useDemoStatus();
  
  // KISS: Kein Banner wenn loading oder Stripe Account vorhanden
  if (isLoading || hasStripeAccount) return null;
  
  const onboardingStep = tenantStatus === 'active' ? 'complete' : tenantStatus === 'onboarding' ? 'onboarding' : 'pending';
  
  return (
    <DemoModeBanner
      onboardingStep={onboardingStep}
      demoOrderCount={demoOrderCount}
      demoCustomerCount={demoCustomerCount}
    />
  );
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const [mounted, setMounted] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  useEffect(() => {
    setMounted(true);
    setSidebarCollapsed(localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true');
  }, []);

  const handleToggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const newValue = !prev;
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(newValue));
      return newValue;
    });
  }, []);

  if (!mounted) {
    return <div className="flex min-h-screen"><div className="flex-1" /></div>;
  }

  // KISS: Ein Guard statt drei verschachtelter Guards
  return (
    <DashboardGuard>
      <Shell
        sidebar={<Sidebar collapsed={sidebarCollapsed} onToggleCollapse={handleToggleSidebar} />}
        topbar={<Header />}
        showBackground
        noise
        orbs
        sidebarCollapsed={sidebarCollapsed}
        className="p-6 flex flex-col min-h-screen"
      >
        <div className="flex-1 space-y-6">
          <DemoBannerWrapper />
          {children}
        </div>
        <Footer />
      </Shell>
    </DashboardGuard>
  );
}
