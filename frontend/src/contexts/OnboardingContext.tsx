'use client';

/**
 * OnboardingContext - v5 (4-Step Masterpiece)
 *
 * Flow:
 * 1. Willkommen → Praxis-Name + Clerk Org
 * 2. Praxis → Erste Behandlung/Service anlegen
 * 3. Stripe → Zahlungen verbinden
 * 4. Erste Zahlung → Simulated Payment (optional, not blocking)
 */

import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useTenant } from './TenantContext';

// ============================================================================
// Types
// ============================================================================

export type OnboardingStep = 'willkommen' | 'praxis' | 'stripe' | 'erste-zahlung' | 'complete';

export interface OnboardingState {
  currentStep: OnboardingStep;
  completedSteps: OnboardingStep[];
  // User data (from Clerk, not user input)
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  // Step 1: Willkommen
  praxisName: string | null;
  // Step 2: Praxis
  firstServiceName: string | null;
  firstServicePrice: number | null;
  firstProductId: string | null;
  // Step 3: Stripe
  stripeConnected: boolean;
  // Step 4: Erste Zahlung
  firstPaymentCompleted: boolean;
  firstOrderId: string | null;
  firstPaymentId: string | null;
  // Completion
  isComplete: boolean;
}

// ============================================================================
// Step Order & Config
// ============================================================================

const STEP_ORDER: OnboardingStep[] = ['willkommen', 'praxis', 'stripe', 'erste-zahlung', 'complete'];
const STORAGE_KEY = 'mojo-onboarding-v5';

// Steps required for onboarding completion (erste-zahlung is optional/bonus)
const CORE_STEPS: OnboardingStep[] = ['willkommen', 'praxis', 'stripe'];

// Step → URL mapping
const STEP_PATHS: Record<OnboardingStep, string> = {
  'willkommen': '/onboarding/willkommen',
  'praxis': '/onboarding/praxis',
  'stripe': '/onboarding/stripe',
  'erste-zahlung': '/onboarding/erste-zahlung',
  'complete': '/dashboard',
};

// ============================================================================
// Initial State
// ============================================================================

const initialState: OnboardingState = {
  currentStep: 'willkommen',
  completedSteps: [],
  firstName: null,
  lastName: null,
  email: null,
  praxisName: null,
  firstServiceName: null,
  firstServicePrice: null,
  firstProductId: null,
  stripeConnected: false,
  firstPaymentCompleted: false,
  firstOrderId: null,
  firstPaymentId: null,
  isComplete: false,
};

// ============================================================================
// Context Type
// ============================================================================

interface OnboardingContextType {
  state: OnboardingState;
  isLoading: boolean;
  progress: number;

  // Simple setters
  update: (partial: Partial<OnboardingState>) => void;
  setPraxisName: (name: string) => void;
  setFirstService: (name: string, price: number, productId: string) => void;
  setFirstPayment: (orderId: string, paymentId: string) => void;

  // Navigation
  completeStep: (step: OnboardingStep) => void;
  goToNextStep: () => void;
  goToPreviousStep: () => void;
  goToStep: (step: OnboardingStep) => void;
  resetOnboarding: () => void;

  // Helpers
  isStepComplete: (step: OnboardingStep) => boolean;
}

const OnboardingContext = createContext<OnboardingContextType | undefined>(undefined);

// ============================================================================
// Helpers
// ============================================================================

function getStepFromPathname(pathname: string | null): OnboardingStep {
  if (!pathname) return 'willkommen';
  if (pathname.includes('/willkommen')) return 'willkommen';
  if (pathname.includes('/praxis')) return 'praxis';
  if (pathname.includes('/stripe')) return 'stripe';
  if (pathname.includes('/erste-zahlung')) return 'erste-zahlung';
  return 'willkommen';
}

// ============================================================================
// Provider
// ============================================================================

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { activeTenant } = useTenant();

  const [state, setState] = useState<OnboardingState>(initialState);
  const [isLoading, setIsLoading] = useState(true);

  // Load from storage
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) setState((prev: OnboardingState) => ({ ...prev, ...JSON.parse(stored) }));
    } catch (e) {
      console.error('Failed to load onboarding state:', e);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Save to storage
  useEffect(() => {
    if (typeof window === 'undefined' || isLoading) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.error('Failed to save onboarding state:', e);
    }
  }, [state, isLoading]);

  // Auto-detect willkommen completion (user already has an org)
  useEffect(() => {
    if (isLoading || !activeTenant) return;
    if (activeTenant.type === 'organization' && !state.completedSteps.includes('willkommen')) {
      setState((prev: OnboardingState) => ({
        ...prev,
        praxisName: prev.praxisName || activeTenant.name,
        completedSteps: [...prev.completedSteps, 'willkommen'] as OnboardingStep[],
      }));
    }
  }, [activeTenant, state.completedSteps, isLoading]);

  // Progress: based on CORE_STEPS only (3 steps = 0/33/66/100)
  const progress = Math.min(
    (state.completedSteps.filter((s: OnboardingStep) => CORE_STEPS.includes(s)).length / CORE_STEPS.length) * 100,
    100
  );

  // Simple update
  const update = useCallback((partial: Partial<OnboardingState>) => {
    setState((prev: OnboardingState) => ({ ...prev, ...partial }));
  }, []);

  // Setters
  const setPraxisName = useCallback((name: string) => {
    update({ praxisName: name });
  }, [update]);

  const setFirstService = useCallback((name: string, price: number, productId: string) => {
    setState((prev: OnboardingState) => ({
      ...prev,
      firstServiceName: name,
      firstServicePrice: price,
      firstProductId: productId,
    }));
  }, []);

  const setFirstPayment = useCallback((orderId: string, paymentId: string) => {
    setState((prev: OnboardingState) => ({
      ...prev,
      firstPaymentCompleted: true,
      firstOrderId: orderId,
      firstPaymentId: paymentId,
    }));
  }, []);

  // Navigation
  const completeStep = useCallback((step: OnboardingStep) => {
    setState((prev: OnboardingState) => {
      const newCompleted = prev.completedSteps.includes(step)
        ? prev.completedSteps
        : [...prev.completedSteps, step];

      // isComplete when all CORE steps are done (erste-zahlung is bonus)
      const coreStepsDone = CORE_STEPS.every(s => newCompleted.includes(s));

      return {
        ...prev,
        completedSteps: newCompleted,
        isComplete: coreStepsDone,
        stripeConnected: step === 'stripe' ? true : prev.stripeConnected,
        firstPaymentCompleted: step === 'erste-zahlung' ? true : prev.firstPaymentCompleted,
      };
    });
  }, []);

  const goToStep = useCallback((step: OnboardingStep) => {
    setState((prev: OnboardingState) => ({ ...prev, currentStep: step }));
    router.push(STEP_PATHS[step]);
  }, [router]);

  const goToNextStep = useCallback(() => {
    const currentStep = getStepFromPathname(pathname);
    const currentIndex = STEP_ORDER.indexOf(currentStep);
    if (currentIndex < STEP_ORDER.length - 1) {
      goToStep(STEP_ORDER[currentIndex + 1]);
    }
  }, [pathname, goToStep]);

  const goToPreviousStep = useCallback(() => {
    const currentStep = getStepFromPathname(pathname);
    const currentIndex = STEP_ORDER.indexOf(currentStep);
    if (currentIndex > 0) {
      goToStep(STEP_ORDER[currentIndex - 1]);
    }
  }, [pathname, goToStep]);

  const resetOnboarding = useCallback(() => {
    setState(initialState);
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  const isStepComplete = useCallback((step: OnboardingStep) => {
    return state.completedSteps.includes(step);
  }, [state.completedSteps]);

  return (
    <OnboardingContext.Provider value={{
      state,
      isLoading,
      progress,
      update,
      setPraxisName,
      setFirstService,
      setFirstPayment,
      completeStep,
      goToNextStep,
      goToPreviousStep,
      goToStep,
      resetOnboarding,
      isStepComplete,
    }}>
      {children}
    </OnboardingContext.Provider>
  );
}

// ============================================================================
// Hook
// ============================================================================

export function useOnboarding() {
  const context = useContext(OnboardingContext);
  if (!context) throw new Error('useOnboarding must be used within OnboardingProvider');
  return context;
}
