'use client';

/**
 * Onboarding Layout - v5 (4-Step Masterpiece)
 *
 * 4 steps: Willkommen → Praxis → Stripe → Erste Zahlung
 * Stepper shows progress based on URL path.
 */

import { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { OnboardingProvider, useOnboarding } from '@/contexts/OnboardingContext';
import { Footer } from '@/components/layout/Footer';
import { Check, CreditCard } from 'lucide-react';
import Link from 'next/link';

const STEPS = [
  { id: 'willkommen', label: 'Willkommen', path: '/onboarding/willkommen' },
  { id: 'praxis', label: 'Praxis', path: '/onboarding/praxis' },
  { id: 'stripe', label: 'Zahlung', path: '/onboarding/stripe' },
  { id: 'erste-zahlung', label: 'Erste Zahlung', path: '/onboarding/erste-zahlung' },
];

function ProgressStepper() {
  const pathname = usePathname();
  const { isStepComplete } = useOnboarding();

  const currentIndex = STEPS.findIndex(s => pathname === s.path);

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div className="flex items-center justify-between">
        {STEPS.map((step, i) => {
          const complete = isStepComplete(step.id as any);
          const current = i === currentIndex;
          const past = i < currentIndex && currentIndex >= 0;

          return (
            <div key={step.id} className="flex flex-col items-center gap-2 flex-1">
              <div className="flex items-center w-full">
                {i > 0 && (
                  <div className={`flex-1 h-0.5 ${past || current ? 'bg-primary' : 'bg-gray-200 dark:bg-gray-700'}`} />
                )}
                <div className={`
                  w-8 h-8 rounded-full flex items-center justify-center border-2 shrink-0 transition-all
                  ${complete ? 'bg-primary border-primary text-white'
                    : current ? 'bg-white dark:bg-gray-900 border-primary text-primary shadow-md scale-110'
                    : 'bg-gray-100 dark:bg-gray-800 border-gray-300 dark:border-gray-600 text-gray-400 dark:text-gray-500'}
                `}>
                  {complete ? <Check className="w-4 h-4" /> : <span className="text-xs font-semibold">{i + 1}</span>}
                </div>
                {i < STEPS.length - 1 && (
                  <div className={`flex-1 h-0.5 ${past && complete ? 'bg-primary' : 'bg-gray-200 dark:bg-gray-700'}`} />
                )}
              </div>
              <span className={`text-xs font-medium text-center ${
                current ? 'text-gray-900 dark:text-gray-100'
                  : complete ? 'text-primary'
                  : 'text-gray-500 dark:text-gray-400'
              }`}>
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function OnboardingHeader() {
  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-white/80 dark:bg-gray-950/80 backdrop-blur-md border-b border-gray-200 dark:border-gray-800">
      <div className="max-w-4xl mx-auto px-4 h-16 flex items-center">
        <Link href="/landing">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#66dd99]">
              <CreditCard className="h-5 w-5 text-black" />
            </div>
            <span className="text-sm font-bold tracking-widest uppercase opacity-80 dark:text-gray-200">payments.mojo</span>
          </div>
        </Link>
      </div>
    </header>
  );
}

function OnboardingLayoutInner({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isErsteZahlung = pathname?.includes('erste-zahlung');

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white dark:from-gray-950 dark:to-gray-900 flex flex-col">
      <OnboardingHeader />
      <div className="pt-24 px-4"><ProgressStepper /></div>
      <main className="flex-1 flex items-center justify-center px-4 pb-12 pt-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.2 }}
            className={`w-full ${isErsteZahlung ? 'max-w-3xl' : 'max-w-2xl'}`}
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>
      <Footer />
    </div>
  );
}

export default function OnboardingLayout({ children }: { children: ReactNode }) {
  return (
    <OnboardingProvider>
      <OnboardingLayoutInner>{children}</OnboardingLayoutInner>
    </OnboardingProvider>
  );
}
