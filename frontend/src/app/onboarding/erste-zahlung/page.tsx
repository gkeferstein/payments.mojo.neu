'use client';

/**
 * Step 4: Erste Zahlung (First Payment - THE AHA MOMENT)
 *
 * 3-phase animation:
 * Phase 1: Ready state - shows product, CTA "Zahlung simulieren"
 * Phase 2: Processing - staggered progress steps
 * Phase 3: Celebration - confetti, proof cards, CTA to dashboard
 *
 * Uses POST /api/v1/onboarding/simulate-first-payment (sandbox mode)
 * Creates REAL order + payment data in the database.
 */

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { useOnboarding } from '@/contexts/OnboardingContext';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import {
  ArrowRight, ArrowLeft, Loader2, AlertCircle,
  CreditCard, CheckCircle2, FileText, ShoppingBag,
  Sparkles, PartyPopper, Smartphone
} from 'lucide-react';

type Phase = 'ready' | 'processing' | 'celebration';

interface SimulationResult {
  order: { id: string; grand_total: number; currency: string; status: string };
  payment: { id: string; amount: number; status: string };
  product: { name: string; price: number };
}

const PROGRESS_STEPS = [
  { label: 'Bestellung erstellt...', delay: 0 },
  { label: 'Zahlung empfangen...', delay: 500 },
  { label: 'Rechnung generiert...', delay: 1000 },
  { label: 'Fertig!', delay: 1500 },
];

export default function ErsteZahlungPage() {
  const router = useRouter();
  const { state, setFirstPayment, completeStep, goToPreviousStep } = useOnboarding();

  const [phase, setPhase] = useState<Phase>('ready');
  const [result, setResult] = useState<SimulationResult | null>(null);
  const [visibleSteps, setVisibleSteps] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [isSkipping, setIsSkipping] = useState(false);

  const serviceName = state.firstServiceName || 'Behandlung';
  const servicePrice = state.firstServicePrice || 0;
  const productId = state.firstProductId;

  // Stagger progress steps during processing phase
  useEffect(() => {
    if (phase !== 'processing') return;

    const timers = PROGRESS_STEPS.map((step, i) =>
      setTimeout(() => setVisibleSteps(i + 1), step.delay)
    );

    return () => timers.forEach(clearTimeout);
  }, [phase]);

  const handleSimulate = useCallback(async () => {
    if (!productId) {
      setError('Kein Produkt gefunden. Bitte gehe zurueck zu Schritt 2.');
      return;
    }

    setPhase('processing');
    setVisibleSteps(0);
    setError(null);

    try {
      const response = await api.post<SimulationResult>('onboarding/simulate-first-payment', {
        product_id: productId,
      });

      setResult(response);

      // Store in onboarding context
      setFirstPayment(response.order.id, response.payment.id);

      // Wait for all progress steps to show, then switch to celebration
      setTimeout(() => {
        completeStep('erste-zahlung');
        setPhase('celebration');
      }, 2200);
    } catch (err: unknown) {
      const error = err as { message?: string; status?: number; data?: { error?: { message?: string } } };

      // If sandbox mode is not enabled, show a graceful message
      if (error.status === 403) {
        setError('Demo-Modus ist nicht aktiviert. Du kannst diesen Schritt ueberspringen.');
      } else {
        setError(error.data?.error?.message || error.message || 'Fehler bei der Simulation.');
      }
      setPhase('ready');
    }
  }, [productId, setFirstPayment, completeStep]);

  const handleSkip = () => {
    setIsSkipping(true);
    router.push('/dashboard');
  };

  const handleGoToDashboard = () => {
    router.push('/dashboard');
  };

  return (
    <div className="space-y-8">
      <AnimatePresence mode="wait">
        {/* ================================================================ */}
        {/* PHASE 1: READY */}
        {/* ================================================================ */}
        {phase === 'ready' && (
          <motion.div
            key="ready"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-8"
          >
            {/* Header */}
            <div className="text-center space-y-3">
              <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto">
                <Smartphone className="w-8 h-8 text-primary" />
              </div>
              <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
                Bereit fuer deine erste Zahlung?
              </h1>
              <p className="text-gray-600 dark:text-gray-400 text-lg">
                Erlebe, was passiert, wenn ein Patient bezahlt.
              </p>
            </div>

            {/* Payment preview card */}
            <div className="mx-auto max-w-sm">
              <div className="bg-white dark:bg-gray-800 rounded-2xl border-2 border-gray-200 dark:border-gray-700 p-6 space-y-4 shadow-lg">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <CreditCard className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider">Zahlung</p>
                    <p className="font-semibold text-gray-900 dark:text-gray-100">{serviceName}</p>
                  </div>
                </div>
                <div className="border-t border-gray-100 dark:border-gray-700 pt-4">
                  <div className="flex justify-between items-end">
                    <span className="text-sm text-gray-500 dark:text-gray-400">Betrag</span>
                    <span className="text-3xl font-bold text-gray-900 dark:text-gray-100">
                      {servicePrice.toFixed(2)} <span className="text-lg">EUR</span>
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Error */}
            {error && (
              <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 text-sm">
                <AlertCircle className="w-4 h-4 shrink-0" /> {error}
              </div>
            )}

            {/* Actions */}
            <div className="flex flex-col items-center gap-3">
              <Button
                size="lg"
                onClick={handleSimulate}
                disabled={!productId}
                className="w-full max-w-sm py-6 text-lg font-semibold"
              >
                Zahlung simulieren <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
              <div className="flex items-center gap-4">
                <button
                  onClick={goToPreviousStep}
                  className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Zurueck
                </button>
                <span className="text-gray-300 dark:text-gray-600">|</span>
                <button
                  onClick={handleSkip}
                  disabled={isSkipping}
                  className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                >
                  {isSkipping ? 'Lade...' : 'Ueberspringen'}
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {/* ================================================================ */}
        {/* PHASE 2: PROCESSING */}
        {/* ================================================================ */}
        {phase === 'processing' && (
          <motion.div
            key="processing"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="flex flex-col items-center justify-center py-8 space-y-8"
          >
            <div className="text-center space-y-2">
              <Loader2 className="w-12 h-12 animate-spin text-primary mx-auto" />
              <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                Zahlung wird verarbeitet...
              </h2>
            </div>

            {/* Staggered progress steps */}
            <div className="w-full max-w-sm space-y-3">
              {PROGRESS_STEPS.map((step, i) => (
                <motion.div
                  key={step.label}
                  initial={{ opacity: 0, x: -20 }}
                  animate={i < visibleSteps ? { opacity: 1, x: 0 } : {}}
                  transition={{ duration: 0.3 }}
                  className={`flex items-center gap-3 ${i < visibleSteps ? '' : 'opacity-0'}`}
                >
                  <CheckCircle2 className="w-5 h-5 text-primary shrink-0" />
                  <span className="text-gray-700 dark:text-gray-300">{step.label}</span>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}

        {/* ================================================================ */}
        {/* PHASE 3: CELEBRATION */}
        {/* ================================================================ */}
        {phase === 'celebration' && (
          <motion.div
            key="celebration"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="space-y-8"
          >
            {/* Big success header */}
            <div className="text-center space-y-4">
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 200, delay: 0.1 }}
                className="relative mx-auto w-20 h-20"
              >
                <div className="absolute inset-0 bg-primary/20 rounded-full blur-xl scale-150" />
                <div className="relative w-20 h-20 rounded-full bg-gradient-to-br from-primary to-primary/80 flex items-center justify-center shadow-xl">
                  <PartyPopper className="w-10 h-10 text-white" />
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
              >
                <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
                  {result?.product.price?.toFixed(2) || servicePrice.toFixed(2)} EUR erhalten!
                </h1>
                <p className="text-lg text-gray-600 dark:text-gray-400 mt-2">
                  Fuer <strong className="text-primary">{serviceName}</strong>
                </p>
              </motion.div>
            </div>

            {/* Proof cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                {
                  icon: ShoppingBag,
                  label: 'Bestellung',
                  sublabel: '#001 erstellt',
                  color: 'text-blue-600 dark:text-blue-400',
                  bg: 'bg-blue-50 dark:bg-blue-950/50',
                  delay: 0.4,
                },
                {
                  icon: CreditCard,
                  label: 'Zahlung',
                  sublabel: 'erfolgreich',
                  color: 'text-green-600 dark:text-green-400',
                  bg: 'bg-green-50 dark:bg-green-950/50',
                  delay: 0.5,
                },
                {
                  icon: FileText,
                  label: 'Rechnung',
                  sublabel: 'erstellt',
                  color: 'text-violet-600 dark:text-violet-400',
                  bg: 'bg-violet-50 dark:bg-violet-950/50',
                  delay: 0.6,
                },
              ].map((card) => (
                <motion.div
                  key={card.label}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: card.delay }}
                  className={`${card.bg} rounded-xl p-4 flex items-center gap-3 border border-gray-100 dark:border-gray-800`}
                >
                  <card.icon className={`w-6 h-6 ${card.color} shrink-0`} />
                  <div>
                    <p className="font-semibold text-gray-900 dark:text-gray-100 text-sm">{card.label}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{card.sublabel}</p>
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Tagline */}
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.7 }}
              className="text-center text-gray-600 dark:text-gray-400"
            >
              So einfach werden deine Patienten dich bezahlen.
            </motion.p>

            {/* CTA to Dashboard */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.8 }}
              className="flex flex-col items-center"
            >
              <Button
                size="lg"
                onClick={handleGoToDashboard}
                className="px-12 py-7 text-xl font-semibold shadow-lg shadow-primary/20 animate-pulse"
              >
                <Sparkles className="w-6 h-6 mr-3" />
                Zum Dashboard
              </Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
