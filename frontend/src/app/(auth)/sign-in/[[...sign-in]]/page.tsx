'use client';

/**
 * Sign-In Page - Verwendet Clerk direkt
 * 
 * Migration: 2026-01-XX - Von auth.mojo Redirect zu direkter Clerk-Integration
 * 
 * FEATURE: Error Boundary für ChunkLoadErrors
 */

import { SignIn } from '@clerk/nextjs';
import { ClerkErrorBoundary } from '@/components/ClerkErrorBoundary';
import { Suspense } from 'react';
import { Loader2 } from 'lucide-react';

function SignInLoader() {
  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="text-center space-y-4">
        <Loader2 className="w-8 h-8 animate-spin text-primary mx-auto" />
        <p className="text-muted-foreground">Lade Anmeldung...</p>
      </div>
    </div>
  );
}

export default function SignInPage() {
  return (
    <ClerkErrorBoundary>
      <Suspense fallback={<SignInLoader />}>
        <div className="flex items-center justify-center min-h-screen">
          <SignIn 
            routing="path"
            path="/sign-in"
            signUpUrl="/signup"
            fallbackRedirectUrl="/onboarding"
          />
        </div>
      </Suspense>
    </ClerkErrorBoundary>
  );
}
