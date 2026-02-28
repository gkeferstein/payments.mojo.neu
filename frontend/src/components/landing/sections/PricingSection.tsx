'use client';

/**
 * PricingSection - Transparent pricing display
 */

import { useRouter } from 'next/navigation';

const CheckIcon = () => (
  <svg className="w-5 h-5 text-primary flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
  </svg>
);

const ArrowIcon = () => (
  <svg className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
  </svg>
);

export function PricingSection() {
  const router = useRouter();

  const features = [
    'Handyzahlung mit iPhone & Android',
    'Automatische Rechnungserstellung',
    'DATEV-Export f\u00fcr Steuerberater',
    'Unbegrenzte Transaktionen',
    'Dashboard & Statistiken',
    'Stripe-Geb\u00fchren inklusive',
    'E-Mail-Support',
  ];

  return (
    <section id="preise" className="relative z-10 py-20 px-4 sm:px-6 lg:px-8">
      <div className="container mx-auto max-w-4xl">
        <div className="text-center mb-16">
          <h2 className="text-3xl sm:text-4xl font-bold mb-4 text-foreground">
            Einfache, transparente <span className="text-primary">Preise</span>
          </h2>
          <p className="text-xl text-muted-foreground">
            Keine monatliche Grundgebühr. Nur 3,9% + 0,50€ pro Transaktion.
          </p>
        </div>

        {/* Pricing Card */}
        <div className="max-w-xl mx-auto">
          <div className="relative p-8 sm:p-10 rounded-3xl bg-card border-2 border-primary/30 shadow-2xl">
            <div className="absolute -top-4 left-1/2 -translate-x-1/2">
              <span className="px-4 py-1.5 rounded-full bg-primary text-white text-sm font-semibold">
                All-inclusive
              </span>
            </div>

            <div className="text-center mb-8">
              <h3 className="text-2xl font-bold text-foreground mb-2">payments.mojo</h3>
              <div className="flex items-baseline justify-center gap-2">
                <span className="text-5xl font-bold text-foreground">3,9%</span>
                <span className="text-muted-foreground">+ 0,50€ pro Transaktion</span>
              </div>
              <p className="text-primary font-semibold mt-2">Keine monatliche Grundgebühr</p>
            </div>

            <div className="space-y-3 mb-8">
              {features.map((feature, idx) => (
                <div key={idx} className="flex items-center gap-3">
                  <CheckIcon />
                  <span className="text-foreground">{feature}</span>
                </div>
              ))}
            </div>

            <button
              onClick={() => router.push('/sign-up')}
              className="group w-full inline-flex items-center justify-center px-8 py-4 text-lg font-semibold rounded-xl bg-primary text-white hover:bg-primary/90 shadow-lg shadow-primary/25 transition-all"
            >
              Jetzt kostenlos starten
              <ArrowIcon />
            </button>

            <p className="text-center text-sm text-muted-foreground mt-4">
              Keine Kreditkarte erforderlich • In 3 Minuten startklar
            </p>
          </div>
        </div>

        {/* Example Calculation */}
        <div className="mt-10 max-w-xl mx-auto">
          <div className="p-6 rounded-2xl bg-muted/50 border border-border">
            <p className="text-sm font-semibold text-foreground mb-3">Beispiel: Physiotherapie-Behandlung</p>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>Dein Patient zahlt</span>
                <span className="font-medium text-foreground">80,00 &euro;</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Geb&uuml;hr (3,9% + 0,50&euro;)</span>
                <span className="font-medium text-foreground">&minus;3,62 &euro;</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-border">
                <span className="font-semibold text-foreground">Du erh&auml;ltst</span>
                <span className="font-bold text-primary text-lg">76,38 &euro;</span>
              </div>
            </div>
          </div>
        </div>

        {/* Trust Elements */}
        <div className="mt-8 flex flex-wrap justify-center gap-6 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <span className="text-emerald-500">&#128274;</span>
            <span>Bank-Level Sicherheit</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-emerald-500">&#10003;</span>
            <span>DSGVO-konform</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-emerald-500">&#127465;&#127466;</span>
            <span>Server in Deutschland</span>
          </div>
        </div>
      </div>
    </section>
  );
}
