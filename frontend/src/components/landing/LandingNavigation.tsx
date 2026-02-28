'use client';

/**
 * Landing Page Navigation
 * 
 * Verwendet ausschließlich Clerk für Authentifizierung.
 * - anonymous: Nicht eingeloggt → "Einloggen" + "Starten"
 * - authenticated: Eingeloggt → "Zum Dashboard"
 */

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@clerk/nextjs';
import { CreditCard } from 'lucide-react';
import { WaitlistModal } from '@/components/waitlist/WaitlistModal';
// KISS: checkRegistrationStatus nicht mehr benötigt - Waitlist-Logik ist im Promise-Step

// Auth-Zustände
type AuthState = 'checking' | 'anonymous' | 'authenticated';

// Payments.mojo Logo Component - wie bei campus.mojo
function PaymentsMojoLogo() {
  return (
    <div className="flex items-center gap-2">
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#66dd99]">
        <CreditCard className="h-5 w-5 text-black" />
      </div>
      <span className="text-sm font-bold tracking-widest uppercase opacity-80">payments.mojo</span>
    </div>
  );
}

/**
 * Landing Navigation Component
 * 
 * Prüft Auth-Status über Clerk und zeigt entsprechende Navigation.
 */
export function LandingNavigation() {
  const { isLoaded, userId } = useAuth();
  const [authState, setAuthState] = useState<AuthState>('checking');
  const [showWaitlist, setShowWaitlist] = useState(false);

  useEffect(() => {
    if (!isLoaded) {
      setAuthState('checking');
      return;
    }

    if (userId) {
      setAuthState('authenticated');
    } else {
      setAuthState('anonymous');
    }
  }, [isLoaded, userId]);

  return (
    <nav className="relative z-50 border-b border-border/40 backdrop-blur-md bg-background/80 sticky top-0" aria-label="Hauptnavigation">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <Link href="/landing" aria-label="Zur Startseite">
            <PaymentsMojoLogo />
          </Link>
          <div className="flex items-center gap-4">
            {authState === 'checking' ? (
              // Show placeholder while checking (prevents flash)
              <div className="w-20 h-8" />
            ) : authState === 'authenticated' ? (
              // User ist eingeloggt → Dashboard
              <Link 
                href="/dashboard" 
                className="inline-flex items-center justify-center px-4 py-2 text-sm font-medium rounded-full bg-primary text-primary-foreground hover:bg-primary/90 shadow-[0_0_20px_rgba(102,221,153,0.3)] hover:shadow-[0_0_30px_rgba(102,221,153,0.5)] transition-all focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
                aria-label="Zum Dashboard navigieren"
              >
                Dashboard
              </Link>
            ) : (
              // anonymous → Login/Start Links
              <>
                <Link
                  href="/sign-in"
                  className="text-sm text-foreground hover:text-primary transition-colors focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 rounded"
                  aria-label="Zum Login"
                >
                  Einloggen
                </Link>
                <Link
                  href="/sign-up"
                  className="inline-flex items-center justify-center px-4 py-2 text-sm font-medium rounded-full bg-primary text-primary-foreground hover:bg-primary/90 shadow-[0_0_20px_rgba(102,221,153,0.3)] hover:shadow-[0_0_30px_rgba(102,221,153,0.5)] transition-all focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
                  aria-label="Mit payments.mojo starten"
                >
                  Starten
                </Link>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Wartelisten-Modal (wird im Promise-Step verwendet, nicht mehr hier) */}
      <WaitlistModal isOpen={showWaitlist} onClose={() => setShowWaitlist(false)} />
    </nav>
  );
}

