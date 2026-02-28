'use client';

/**
 * Step 2: Praxis (Practice Setup)
 *
 * Creates the user's first product/service.
 * Health-specific language: "Behandlung" not "Produkt".
 * Data flows forward to Step 3 (price demo) and Step 4 (simulated payment).
 */

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useOnboarding } from '@/contexts/OnboardingContext';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ArrowRight, ArrowLeft, Loader2, AlertCircle, HeartPulse, CheckCircle2 } from 'lucide-react';

const DURATION_OPTIONS = [30, 45, 60, 90] as const;

interface ProductResponse {
  id: string;
  name: string;
  price: number;
}

export default function PraxisPage() {
  const { state, setFirstService, completeStep, goToNextStep, goToPreviousStep, isLoading: onboardingLoading } = useOnboarding();

  const [serviceName, setServiceName] = useState(state.firstServiceName || '');
  const [price, setPrice] = useState(state.firstServicePrice?.toString() || '');
  const [duration, setDuration] = useState<number>(60);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);

  // Restore from context
  useEffect(() => {
    if (onboardingLoading) return;
    if (state.firstServiceName && !serviceName) setServiceName(state.firstServiceName);
    if (state.firstServicePrice && !price) setPrice(state.firstServicePrice.toString());
  }, [onboardingLoading, state.firstServiceName, state.firstServicePrice]);

  const handlePriceChange = (value: string) => {
    // Only allow numbers and one decimal point
    const cleaned = value.replace(/[^0-9.,]/g, '').replace(',', '.');
    setPrice(cleaned);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const trimmedName = serviceName.trim();
    const numericPrice = parseFloat(price);

    if (!trimmedName) {
      setError('Bitte gib einen Namen fuer deine Behandlung ein.');
      return;
    }

    if (isNaN(numericPrice) || numericPrice <= 0) {
      setError('Bitte gib einen gueltigen Preis ein.');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const product = await api.post<ProductResponse>('products', {
        name: trimmedName,
        price: numericPrice,
        currency: 'EUR',
        product_type: 'service',
        product_category: 'health',
        status: 'active',
        metadata: {
          duration_minutes: duration,
          source: 'onboarding',
        },
      });

      // Store in onboarding state
      setFirstService(trimmedName, numericPrice, product.id);

      // Brief success feedback
      setShowSuccess(true);
      setTimeout(() => {
        completeStep('praxis');
        goToNextStep();
      }, 800);
    } catch (err: unknown) {
      const error = err as { message?: string; data?: { error?: { message?: string } } };
      setError(error.data?.error?.message || error.message || 'Fehler beim Speichern. Bitte erneut versuchen.');
      setIsLoading(false);
    }
  };

  // Success animation
  if (showSuccess) {
    return (
      <motion.div
        className="flex flex-col items-center justify-center py-20"
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
      >
        <CheckCircle2 className="w-16 h-16 text-primary mb-4" />
        <p className="text-xl font-semibold text-gray-900 dark:text-gray-100">
          {serviceName} angelegt
        </p>
      </motion.div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <motion.div
        className="text-center space-y-3"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
      >
        <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto">
          <HeartPulse className="w-8 h-8 text-primary" />
        </div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
          Deine erste Behandlung
        </h1>
        <p className="text-gray-600 dark:text-gray-400 text-lg">
          Was ist deine haeufigste Behandlung?
        </p>
      </motion.div>

      {/* Form */}
      <motion.form
        onSubmit={handleSubmit}
        className="space-y-6"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
      >
        {/* Service name */}
        <div className="space-y-2">
          <label htmlFor="service-name" className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Behandlung
          </label>
          <Input
            id="service-name"
            placeholder="z.B. Krankengymnastik, Massage, Coaching-Sitzung"
            value={serviceName}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => { setServiceName(e.target.value); setError(null); }}
            disabled={isLoading}
            className="h-14 text-lg"
            autoFocus
          />
        </div>

        {/* Price */}
        <div className="space-y-2">
          <label htmlFor="service-price" className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Preis
          </label>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 dark:text-gray-400 text-lg font-medium">
              EUR
            </span>
            <Input
              id="service-price"
              type="text"
              inputMode="decimal"
              placeholder="z.B. 80"
              value={price}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => { handlePriceChange(e.target.value); setError(null); }}
              disabled={isLoading}
              className="h-14 text-lg pl-16"
            />
          </div>
        </div>

        {/* Duration pills */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Dauer <span className="text-gray-400 dark:text-gray-500 font-normal">(optional)</span>
          </label>
          <div className="flex gap-2">
            {DURATION_OPTIONS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDuration(d)}
                className={`flex-1 py-3 rounded-lg text-sm font-medium transition-all border ${
                  duration === d
                    ? 'bg-primary text-white border-primary'
                    : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-primary/50'
                }`}
              >
                {d} Min
              </button>
            ))}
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
            type="submit"
            size="lg"
            disabled={isLoading || !serviceName.trim() || !price}
            className="w-full py-6 text-lg font-semibold"
          >
            {isLoading ? (
              <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Speichere...</>
            ) : (
              <>Speichern und weiter <ArrowRight className="w-5 h-5 ml-2" /></>
            )}
          </Button>
          <button
            type="button"
            onClick={goToPreviousStep}
            disabled={isLoading}
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <ArrowLeft className="w-4 h-4" />
            Zurueck
          </button>
        </div>
      </motion.form>

      {/* Hint */}
      <motion.p
        className="text-center text-sm text-gray-400 dark:text-gray-500"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.4 }}
      >
        Du kannst spaeter weitere Behandlungen hinzufuegen.
      </motion.p>
    </div>
  );
}
