'use client';

/**
 * Onboarding Router - Leitet zum naechsten Step (v5)
 */

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useOnboarding } from '@/contexts/OnboardingContext';
import { Loader2 } from 'lucide-react';

export default function OnboardingPage() {
  const router = useRouter();
  const { state, isLoading, isStepComplete } = useOnboarding();

  useEffect(() => {
    if (isLoading) return;

    // Find first incomplete step
    if (!isStepComplete('willkommen')) return router.replace('/onboarding/willkommen');
    if (!isStepComplete('praxis')) return router.replace('/onboarding/praxis');
    if (!isStepComplete('stripe')) return router.replace('/onboarding/stripe');

    // Core steps done → go to erste-zahlung or dashboard
    if (state.isComplete) {
      if (!isStepComplete('erste-zahlung')) {
        return router.replace('/onboarding/erste-zahlung');
      }
      return router.replace('/dashboard');
    }

    // Fallback
    router.replace('/onboarding/willkommen');
  }, [isLoading, state.isComplete, isStepComplete, router]);

  return (
    <div className="flex items-center justify-center min-h-[400px]">
      <Loader2 className="w-8 h-8 animate-spin text-primary" />
    </div>
  );
}
