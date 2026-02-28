'use client';

/**
 * DashboardGuard - KISS: Ein Guard für alle Dashboard-Checks
 * 
 * Konsolidiert die Logik von:
 * - BusinessGuard (Organisation vorhanden?)
 * - OnboardingGuard (Onboarding abgeschlossen?)
 * - SetupGuard (Setup erforderlich?)
 * 
 * Ein Loading-State, eine klare Reihenfolge, einfach zu debuggen.
 */

import { ReactNode, useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '@/contexts/AppContext';
import { useTenant } from '@/contexts/TenantContext';
import { useDemoStatus } from '@/hooks/useTenantData';
import { MojoBackground } from '@/components/branding/MojoBackground';
import { MojoLogo } from '@/components/branding/MojoLogo';
import { Button } from '@/components/ui/button';
import { Building2, ArrowRight, Loader2 } from 'lucide-react';

// WICHTIG: Muss mit OnboardingContext übereinstimmen!
const ONBOARDING_STORAGE_KEY = 'mojo-onboarding-v5';

// Routen die ohne Organisation erlaubt sind
const ALLOWED_WITHOUT_ORG = ['/setup', '/team'];

// Admin-Routen die Platform Admins immer aufrufen können
const ADMIN_ROUTES = ['/tenants', '/platform-settings', '/changelog', '/api-docs'];

// Routen die Onboarding-Check überspringen
const SKIP_ONBOARDING_CHECK = ['/onboarding', '/sign-in', '/sign-up', '/signup', '/landing', '/'];

interface DashboardGuardProps {
  children: ReactNode;
}

/**
 * Business-Setup Screen - Wird angezeigt wenn keine Organisation vorhanden ist
 */
function BusinessSetupScreen({ onLogout }: { onLogout: () => void }) {
  return (
    <MojoBackground orbs noise>
      <div className="flex min-h-screen flex-col items-center justify-center p-4">
        <div className="mx-auto flex w-full max-w-md flex-col items-center space-y-8 text-center">
          <MojoLogo size="lg" mode="dark" />
          
          <div className="space-y-4">
            <div className="flex items-center justify-center">
              <div className="rounded-full bg-primary/10 p-4">
                <Building2 className="h-12 w-12 text-primary" />
              </div>
            </div>
            
            <h1 className="text-2xl font-bold tracking-tight">
              Business einrichten
            </h1>
            
            <p className="text-muted-foreground">
              Um payments.mojo zu nutzen, benötigst du ein Business-Profil.
              Richte jetzt dein Business ein, um Zahlungen zu empfangen.
            </p>
          </div>
          
          <div className="flex flex-col gap-4 w-full">
            <Button 
              size="lg" 
              className="w-full gap-2"
              onClick={() => window.location.href = '/team'}
            >
              Business einrichten
              <ArrowRight className="h-4 w-4" />
            </Button>
            
            <Button 
              variant="ghost" 
              onClick={onLogout}
              className="w-full"
            >
              Abmelden
            </Button>
          </div>
        </div>
      </div>
    </MojoBackground>
  );
}

/**
 * Loading Screen - Wird während des Ladens angezeigt
 */
function LoadingScreen() {
  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="text-center space-y-4">
        <Loader2 className="w-8 h-8 animate-spin text-primary mx-auto" />
        <p className="text-muted-foreground">Lade...</p>
      </div>
    </div>
  );
}

/**
 * Liest Onboarding-Status aus localStorage
 */
interface OnboardingState {
  isComplete: boolean;
  stripeConnected: boolean;
  completedSteps: string[];
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  praxisName: string | null;
  firstServiceName: string | null;
  firstProductId: string | null;
}

function getOnboardingState(): OnboardingState | null {
  if (typeof window === 'undefined') return null;
  
  try {
    const stored = localStorage.getItem(ONBOARDING_STORAGE_KEY);
    return stored ? JSON.parse(stored) : null;
  } catch {
    return null;
  }
}

/**
 * Ermittelt den nächsten Onboarding-Schritt basierend auf completedSteps
 * v5: 4-step flow - Willkommen → Praxis → Stripe (erste-zahlung is optional)
 */
function getNextOnboardingStep(state: OnboardingState | null, hasOrg: boolean): string | null {
  if (!state) {
    return '/onboarding/willkommen';
  }

  const completed = state.completedSteps || [];

  if (!completed.includes('willkommen') && !hasOrg) return '/onboarding/willkommen';
  if (!completed.includes('praxis') && !state.firstProductId) return '/onboarding/praxis';
  if (!completed.includes('stripe') && !state.stripeConnected) return '/onboarding/stripe';
  // erste-zahlung is optional - don't block dashboard access

  return null;
}

/**
 * DashboardGuard - Konsolidierter Guard für alle Dashboard-Checks
 * 
 * Prüft in dieser Reihenfolge:
 * 1. Auth & Tenant geladen?
 * 2. Platform Admin? → Automatisch zur Platform-View wechseln wenn keine Organisation
 * 3. Hat User eine Organisation? (→ BusinessSetupScreen)
 * 4. Ist Onboarding abgeschlossen? (→ Redirect zu Onboarding)
 * 5. Ist Setup erforderlich? (→ Redirect zu /setup)
 * 
 * Platform Admins:
 * - Können ohne Organisation rein
 * - Können Onboarding überspringen (in Platform-View)
 * - Können alle Admin-Routen aufrufen
 */
export function DashboardGuard({ children }: DashboardGuardProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { logout, isLoading: authLoading, isAuthenticated, user } = useAuth();
  const { activeTenant, tenants, isLoading: tenantLoading, isPlatformView, switchToPlatform } = useTenant();
  const { setupRequired, isLoading: setupLoading } = useDemoStatus();
  
  const [guardState, setGuardState] = useState<'loading' | 'no-org' | 'ready'>('loading');
  const isPlatformAdmin = user?.is_platform_admin === true;

  useEffect(() => {
    // 1. Warte bis alles geladen ist
    if (authLoading || tenantLoading) {
      setGuardState('loading');
      return;
    }
    
    // 2. Nicht eingeloggt? → Kein Check nötig (Middleware handled das)
    if (!isAuthenticated) {
      setGuardState('ready');
      return;
    }
    
    // 3. Platform Admins: Automatisch zur Platform-View wechseln wenn keine Organisation
    if (isPlatformAdmin && !isPlatformView) {
      const hasAnyOrganization = tenants.some((t: { type: string }) => t.type === 'organization');
      if (!hasAnyOrganization) {
        // Automatisch zur Platform-View wechseln
        switchToPlatform();
        return; // Wird nach Reload in Platform-View sein
      }
    }
    
    // 4. Prüfe Organisation (Platform Admins in Platform-View brauchen keine Organisation)
    const isPlatformViewActive = activeTenant?.type === 'platform' || (isPlatformAdmin && isPlatformView);
    const hasActiveOrganization = activeTenant?.type === 'organization';
    const hasAnyOrganization = tenants.some((t: { type: string }) => t.type === 'organization');
    const hasOrganization = isPlatformViewActive || hasActiveOrganization || hasAnyOrganization;
    
    // Erlaube bestimmte Pfade ohne Organisation
    const isAllowedPath = ALLOWED_WITHOUT_ORG.some(p => pathname?.startsWith(p));
    
    // Admin-Routen sind für Platform Admins immer erlaubt
    const isAdminRoute = ADMIN_ROUTES.some(r => pathname?.startsWith(r));
    
    // Platform Admins in Platform-View oder auf Admin-Routen brauchen keine Organisation
    if (!hasOrganization && !isAllowedPath && !isPlatformViewActive && !isAdminRoute) {
      setGuardState('no-org');
      return;
    }
    
    // 5. Prüfe Onboarding-Status (Platform Admins in Platform-View skippen Onboarding)
    const shouldSkipOnboardingCheck = SKIP_ONBOARDING_CHECK.some(
      r => pathname === r || pathname?.startsWith(r + '/')
    ) || isPlatformViewActive || isAdminRoute; // Platform Admins in Platform-View oder auf Admin-Routen skippen Onboarding
    
    if (!shouldSkipOnboardingCheck) {
      const onboardingState = getOnboardingState();
      const isComplete = onboardingState?.isComplete === true;
      
      // KISS: Wenn Onboarding komplett ist, kein Redirect nötig
      if (!isComplete) {
        // Ermittle den nächsten Schritt
        const nextStep = getNextOnboardingStep(onboardingState, hasActiveOrganization || isPlatformViewActive);
        
        if (nextStep) {
          router.replace(nextStep);
          return;
        }
      }
    }
    
    // 6. Prüfe Setup-Erfordernis (nur für Organization-Tenants, nicht für Platform-View)
    if (!setupLoading && setupRequired && activeTenant?.type === 'organization' && pathname !== '/setup') {
      router.replace('/setup');
      return;
    }
    
    // Alles OK!
    setGuardState('ready');
  }, [
    authLoading, 
    tenantLoading, 
    isAuthenticated, 
    activeTenant, 
    tenants, 
    pathname, 
    router,
    setupRequired,
    setupLoading,
    isPlatformAdmin,
    isPlatformView,
    switchToPlatform,
  ]);

  // Render basierend auf Guard-State
  switch (guardState) {
    case 'loading':
      return <LoadingScreen />;
    case 'no-org':
      return <BusinessSetupScreen onLogout={logout} />;
    case 'ready':
      return <>{children}</>;
  }
}
