'use client';

/**
 * Register Confirm Page
 * 
 * DEPRECATED: Mit Clerk ist diese Seite nicht mehr notwendig.
 * Redirect zu Dashboard, da Clerk die Authentifizierung direkt übernimmt.
 */

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@clerk/nextjs';
import { Loader2 } from 'lucide-react';

export default function RegisterConfirmPage() {
  const router = useRouter();
  const { isLoaded, userId } = useAuth();

  // Mit Clerk ist diese Seite nicht mehr notwendig - Redirect zu Dashboard
  useEffect(() => {
    if (isLoaded) {
      if (userId) {
        router.push('/dashboard');
      } else {
        router.push('/sign-up');
      }
    }
  }, [isLoaded, userId, router]);

  // Loading State während Redirect
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <Loader2 className="w-8 h-8 animate-spin mx-auto text-primary mb-4" />
        <p className="text-muted-foreground">Weiterleitung...</p>
      </div>
    </div>
  );
}
