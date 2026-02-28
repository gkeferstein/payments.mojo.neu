'use client';

import * as React from 'react';
import { Sparkles, ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

interface DemoModeBannerProps {
  onboardingStep?: 'pending' | 'onboarding' | 'complete';
  demoOrderCount?: number;
  demoCustomerCount?: number;
  onDismiss?: () => void; // Wird nicht mehr verwendet, aber für Kompatibilität behalten
  className?: string;
}

/**
 * Demo Mode Banner (Präsent und nicht wegklickbar)
 * 
 * Auffälliger Banner der den Demo-Modus anzeigt.
 * Kann nicht geschlossen werden und ist immer sichtbar.
 */
export function DemoModeBanner({
  onboardingStep = 'pending',
  demoOrderCount = 0,
  demoCustomerCount = 0,
  className,
}: DemoModeBannerProps) {
  // Don't show if onboarding is complete
  if (onboardingStep === 'complete') {
    return null;
  }

  // Determine next step
  const nextStepUrl = onboardingStep === 'pending' 
    ? '/settings/channels' 
    : '/settings/payment-providers';
  const nextStepText = onboardingStep === 'pending' 
    ? 'Kanal verbinden' 
    : 'Stripe verbinden';

  return (
    <div
      className={cn(
        'bg-gradient-to-r from-amber-500/20 via-amber-400/15 to-amber-500/20',
        'border-b-2 border-amber-500/40',
        'dark:from-amber-900/30 dark:via-amber-800/20 dark:to-amber-900/30',
        'dark:border-amber-700/50',
        'shadow-sm',
        className
      )}
    >
      <div className="container mx-auto px-6 py-4">
        <div className="flex items-center justify-between gap-6">
          {/* Left: Info - Größer und präsenter */}
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-500/30 text-amber-800 dark:text-amber-200 text-sm font-semibold shadow-sm">
              <Sparkles className="w-4 h-4" />
              Demo-Modus
            </span>
            <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
              <span className="text-base font-medium text-amber-900 dark:text-amber-100">
                Du siehst Beispieldaten.
              </span>
              {(demoOrderCount > 0 || demoCustomerCount > 0) && (
                <span className="text-sm text-amber-700/80 dark:text-amber-300/80">
                  ({demoOrderCount} Bestellungen, {demoCustomerCount} Kunden)
                </span>
              )}
            </div>
          </div>

          {/* Right: Action Button - Größer */}
          <div className="flex-shrink-0">
            <Link
              href={nextStepUrl}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-amber-600 text-white hover:bg-amber-700 active:bg-amber-800 transition-all shadow-md hover:shadow-lg"
            >
              {nextStepText}
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Compact Demo Badge
 * Can be shown next to individual items that are demo data
 */
export function DemoBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full',
        'bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-700',
        'dark:bg-amber-900/30 dark:text-amber-300',
        className
      )}
    >
      <Sparkles className="h-2.5 w-2.5" />
      Demo
    </span>
  );
}

export default DemoModeBanner;

