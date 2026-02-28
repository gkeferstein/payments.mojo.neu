'use client';

/**
 * Stripe Page - Kombinierte View
 * 
 * Ein einziger Screen: Warum Stripe + Connect-Button
 * Response Parsing normalisiert für konsistente API-Handhabung.
 */

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useOnboarding } from '@/contexts/OnboardingContext';
import { useTenant } from '@/contexts/TenantContext';
import { useAuth } from '@/contexts/AppContext';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import {
  ArrowRight, ArrowLeft, CreditCard, Shield, Zap, CheckCircle2,
  Loader2, AlertCircle, Globe
} from 'lucide-react';
import dynamic from 'next/dynamic';

const StripeRedirectOverlay = dynamic(
  () => import('@/components/StripeRedirectOverlay').then(mod => mod.StripeRedirectOverlay),
  { ssr: false }
);

const BENEFITS = [
  { icon: Zap, text: 'In 5 Min eingerichtet' },
  { icon: Shield, text: 'Bank-Level Sicherheit' },
  { icon: Globe, text: 'Alle Zahlungsmethoden' },
];

const CHECKLIST = [
  'Ausweis oder Gewerbenachweis',
  'IBAN',
  'Steuer-ID (optional)',
];

// KISS: Normalisiert API Response (kann {data: {...}} oder direkt {...} sein)
function extractData<T>(response: { data?: T } | T): T {
  return (response && typeof response === 'object' && 'data' in response) ? response.data as T : response as T;
}

// Loading Fallback für Suspense
function StripePageLoading() {
  return (
    <div className="flex flex-col items-center justify-center py-20">
      <Loader2 className="w-10 h-10 animate-spin text-primary" />
      <p className="mt-4 text-gray-600">Lade...</p>
    </div>
  );
}

// Main Export mit Suspense-Boundary (Next.js 15 Requirement für useSearchParams)
export default function StripePage() {
  return (
    <Suspense fallback={<StripePageLoading />}>
      <StripePageContent />
    </Suspense>
  );
}

function StripePageContent() {
  const searchParams = useSearchParams();
  const { state, completeStep, goToNextStep, goToPreviousStep } = useOnboarding();
  const { activeTenant, isLoading: tenantLoading } = useTenant();
  const { authLoaded } = useAuth();

  // Personalization from previous steps
  const serviceName = state.firstServiceName;
  const servicePrice = state.firstServicePrice;
  const firstName = state.firstName;
  
  const [isLoading, setIsLoading] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showRedirectOverlay, setShowRedirectOverlay] = useState(false);
  const [stripeRedirectUrl, setStripeRedirectUrl] = useState<string | null>(null);

  // KISS: Nur Status prüfen wenn von Stripe zurückgekommen (completed=true)
  useEffect(() => {
    const completed = searchParams.get('completed') === 'true';
    
    // WICHTIG: Nur prüfen wenn completed=true, sonst nichts tun
    if (!completed) {
      setIsChecking(false);
      return;
    }
    
    // Warten bis alles geladen ist
    if (!authLoaded || tenantLoading || !activeTenant) {
      return;
    }

    setIsChecking(true);
    
    // Timeout: Max 5 Sekunden, dann abbrechen
    const timeout = setTimeout(() => {
      setIsChecking(false);
    }, 5000);

    const checkStatus = async () => {
      try {
        interface StripeOnboardingStatus {
          details_submitted?: boolean;
          charges_enabled?: boolean;
          [key: string]: unknown;
        }
        const response = await api.get<{ stripe_onboarding_status: StripeOnboardingStatus }>(`tenants/${activeTenant.id}`);
        
        // KISS: Normalisierte Response-Extraktion
        const data = extractData<{ stripe_onboarding_status: StripeOnboardingStatus }>(response);
        const status = data.stripe_onboarding_status;
        
        // STRICT: Nur weiterleiten wenn BEIDE Bedingungen erfüllt sind
        if (status?.details_submitted === true && status?.charges_enabled === true) {
          completeStep('stripe');
          goToNextStep();
        } else {
          setError('Stripe-Onboarding noch nicht abgeschlossen. Bitte erneut verbinden.');
        }
      } catch {
        setError('Fehler beim Prüfen des Stripe-Status. Bitte erneut verbinden.');
      } finally {
        setIsChecking(false);
        clearTimeout(timeout);
      }
    };

    // Kurz warten (2 Sekunden), dann prüfen (Stripe braucht Zeit zum Aktualisieren)
    const checkTimeout = setTimeout(checkStatus, 2000);
    
    return () => {
      clearTimeout(timeout);
      clearTimeout(checkTimeout);
    };
  }, [searchParams, authLoaded, tenantLoading, activeTenant, completeStep, goToNextStep]);

  const handleConnect = async () => {
    if (!activeTenant) {
      setError('Kein Business gefunden.');
      return;
    }
    
    setIsLoading(true);
    setError(null);
    
    try {
      // KISS: Prefill-Daten direkt im Body senden (nicht in prefill_data Objekt)
      const response = await api.post<{ onboarding_url: string }>(`tenants/${activeTenant.id}/onboard`, {
        return_url: `${window.location.origin}/onboarding/stripe?completed=true`,
        refresh_url: `${window.location.origin}/onboarding/stripe`,
        firstName: state.firstName,
        lastName: state.lastName,
        email: state.email,
        businessName: state.praxisName || activeTenant.name,
      });

      // KISS: Normalisierte Response-Extraktion
      const data = extractData<{ onboarding_url: string }>(response);
      
      if (data.onboarding_url) {
        // Speichere URL und zeige schönen Redirect-Overlay
        setStripeRedirectUrl(data.onboarding_url);
        setShowRedirectOverlay(true);
      } else {
        setError('Stripe-Link konnte nicht erstellt werden. Bitte erneut versuchen.');
        setIsLoading(false);
      }
    } catch (err: unknown) {
      // Bessere Fehlermeldungen
      let errorMessage = 'Verbindungsfehler. Bitte erneut versuchen.';
      const error = err as { status?: number; data?: { error?: { message?: string } }; message?: string };
      if (error.status === 404) {
        errorMessage = 'Business nicht gefunden. Bitte Seite neu laden.';
      } else if (error.status === 500) {
        errorMessage = 'Server-Fehler. Bitte später erneut versuchen.';
      } else if (error.data?.error?.message) {
        errorMessage = error.data.error.message;
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      setError(errorMessage);
      setIsLoading(false);
    }
  };

  // Callback für den Overlay - führt den eigentlichen Redirect durch
  const handleStripeRedirect = () => {
    if (stripeRedirectUrl) {
      window.location.href = stripeRedirectUrl;
    }
  };

  // Loading: Nur wenn von Stripe zurückgekommen
  if (isChecking) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <Loader2 className="w-10 h-10 animate-spin text-primary" />
        <p className="mt-4 text-gray-600">Prüfe Stripe-Status...</p>
      </div>
    );
  }

  // No tenant? Show error
  if (!activeTenant && authLoaded && !tenantLoading) {
    return (
      <div className="space-y-6">
        <div className="p-4 rounded-xl bg-red-50 border border-red-200">
          <p className="text-sm text-red-700">
            Bitte zuerst ein Business erstellen.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header - personalized with service name */}
      <div className="text-center space-y-2">
        <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto">
          <CreditCard className="w-7 h-7 text-primary" />
        </div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
          {serviceName ? `Damit du fuer ${serviceName} bezahlt wirst` : 'Zahlungen empfangen'}
        </h1>
        <p className="text-gray-600 dark:text-gray-400">
          Verbinde Stripe, um sofort Geld von Kunden zu empfangen.
        </p>
      </div>

      {/* Fee example - personalized */}
      {serviceName && servicePrice && servicePrice > 0 && (
        <div className="p-4 rounded-xl bg-primary/5 dark:bg-primary/10 border border-primary/20">
          <p className="text-sm text-gray-700 dark:text-gray-300">
            <strong>Beispiel:</strong>{' '}
            {firstName || 'Du'} nimmt <strong>{servicePrice.toFixed(2)} EUR</strong> fuer {serviceName} an
            {' → '}<strong>{(servicePrice - (servicePrice * 0.039 + 0.50)).toFixed(2)} EUR</strong> auf deinem Konto
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            3,9% + 0,50 EUR pro Transaktion · Keine Grundgebuehr
          </p>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      {/* Benefits */}
      <div className="grid grid-cols-2 gap-3">
        {BENEFITS.map(({ icon: Icon, text }) => (
          <div key={text} className="flex items-center gap-2 p-3 rounded-lg bg-gray-50">
            <Icon className="w-4 h-4 text-primary shrink-0" />
            <span className="text-sm text-gray-700">{text}</span>
          </div>
        ))}
      </div>

      {/* Checklist */}
      <div className="p-4 rounded-xl bg-amber-50/50 border border-amber-200/50">
        <p className="text-sm font-medium text-gray-700 mb-2">Halte bereit:</p>
        <ul className="space-y-1.5">
          {CHECKLIST.map((item) => (
            <li key={item} className="flex items-center gap-2 text-sm text-gray-600">
              <CheckCircle2 className="w-4 h-4 text-amber-500" />
              {item}
            </li>
          ))}
        </ul>
      </div>

      {/* Connect Button */}
      <div className="flex flex-col items-center gap-3">
        <Button
          size="lg"
          onClick={handleConnect}
          disabled={isLoading || !activeTenant}
          className="w-full py-5 text-base font-semibold"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-5 h-5 mr-2 animate-spin" /> 
              Bereite vor...
            </>
          ) : (
            <>Mit Stripe verbinden <ArrowRight className="w-5 h-5 ml-2" /></>
          )}
        </Button>
        <button
          onClick={goToPreviousStep}
          disabled={isLoading}
          className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <ArrowLeft className="w-4 h-4" />
          Zurück
        </button>
      </div>
      
      {/* Info-Box: Was passiert beim Klick */}
      {!isLoading && (
        <div className="p-4 rounded-xl bg-blue-50 border border-blue-200">
          <p className="text-sm text-blue-800">
            <strong>Was passiert?</strong> Du wirst zu Stripe weitergeleitet, um dein Konto zu verifizieren. 
            Das dauert nur 2-3 Minuten. Nach Abschluss kommst du automatisch zurück.
          </p>
        </div>
      )}

      <p className="text-center text-gray-400 text-xs">
        Stripe ist der sichere Zahlungsanbieter von Amazon, Google und Shopify.
      </p>

      <StripeRedirectOverlay
        isVisible={showRedirectOverlay}
        onRedirect={handleStripeRedirect}
      />
    </div>
  );
}
