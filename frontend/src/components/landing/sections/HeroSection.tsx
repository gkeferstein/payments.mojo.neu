'use client';

import { useRegistrationStatus } from '@/hooks/useRegistrationStatus';

const CheckCircle = () => (
  <svg className="w-5 h-5 text-primary flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
  </svg>
);

const ArrowRight = () => (
  <svg className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
  </svg>
);

interface HeroSectionProps {
  onCTAClick: (e?: React.MouseEvent) => void | Promise<void>;
}

export function HeroSection({ onCTAClick }: HeroSectionProps) {
  const { isLoading: statusLoading } = useRegistrationStatus();

  return (
    <section
      className="relative z-10 pt-8 sm:pt-16 pb-16 sm:pb-24 px-4 sm:px-6 lg:px-8"
      aria-label="Hero-Bereich"
    >
      <div className="container mx-auto max-w-6xl">
        <div className="grid lg:grid-cols-2 gap-12 items-center">

          {/* Left: Copy */}
          <div className="max-w-xl">
            {/* Badge */}
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/30 text-sm font-medium text-emerald-700 dark:text-emerald-400 mb-6">
              <span>Speziell f&uuml;r Therapeuten, Heilpraktiker &amp; Coaches</span>
            </div>

            {/* Headline */}
            <h1 className="text-4xl sm:text-5xl lg:text-[3.5rem] font-bold tracking-tight mb-6 leading-[1.1]">
              <span className="text-foreground">Behandlung fertig.</span>
              <br />
              <span className="text-foreground">Handy z&uuml;cken.</span>
              <br />
              <span className="text-primary">Bezahlt.</span>
            </h1>

            {/* Subheadline */}
            <p className="text-xl text-muted-foreground mb-8 leading-relaxed">
              Nimm Kartenzahlungen mit deinem Smartphone an &ndash; ohne Kartenleser, ohne Technik-Stress.
              Rechnung und Steuerexport passieren automatisch.
            </p>

            {/* CTA */}
            <div className="flex flex-col sm:flex-row items-start gap-4 mb-8">
              <button
                onClick={onCTAClick}
                disabled={statusLoading}
                className="group inline-flex items-center justify-center px-8 py-4 text-lg font-semibold rounded-xl bg-primary text-white hover:bg-primary/90 shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/30 transition-all w-full sm:w-auto disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
                aria-label="Jetzt kostenlos starten"
              >
                Jetzt kostenlos starten
                <ArrowRight />
              </button>
              <a
                href="#so-funktioniert-es"
                className="inline-flex items-center justify-center px-8 py-4 text-lg font-medium rounded-xl border border-border bg-card hover:bg-muted transition-all w-full sm:w-auto focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
              >
                So funktioniert&apos;s
              </a>
            </div>

            {/* Trust Signals */}
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
              <div className="flex items-center gap-2">
                <CheckCircle />
                <span>Keine Grundgeb&uuml;hr</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle />
                <span>Kein Kartenleser n&ouml;tig</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle />
                <span>DSGVO &amp; GoBD konform</span>
              </div>
            </div>
          </div>

          {/* Right: Phone Mockup */}
          <div className="flex justify-center lg:justify-end">
            <HeroPhoneMockup />
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * Phone mockup showing the core value prop:
 * Tap-to-Pay after a treatment session
 */
function HeroPhoneMockup() {
  return (
    <div className="relative">
      {/* Glow effect */}
      <div className="absolute -inset-4 bg-primary/10 rounded-[3rem] blur-2xl" aria-hidden="true" />

      {/* Phone frame */}
      <div className="relative bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-2xl border border-border p-3 w-[300px] sm:w-[320px]">
        <div className="bg-gradient-to-b from-slate-900 to-slate-800 rounded-[2rem] p-5 text-white min-h-[520px] flex flex-col">
          {/* Status bar */}
          <div className="flex items-center justify-between mb-6">
            <span className="text-xs opacity-60">9:41</span>
            <div className="w-20 h-5 bg-black rounded-full" />
            <div className="flex gap-1 items-center">
              <div className="w-4 h-2 bg-white/60 rounded-sm" />
              <div className="w-2 h-2 bg-white/60 rounded-full" />
            </div>
          </div>

          {/* Payment success state */}
          <div className="flex-1 flex flex-col items-center justify-center text-center px-2">
            {/* Success checkmark */}
            <div className="w-20 h-20 rounded-full bg-emerald-500/20 flex items-center justify-center mb-6">
              <div className="w-14 h-14 rounded-full bg-emerald-500 flex items-center justify-center">
                <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                </svg>
              </div>
            </div>

            <p className="text-sm text-white/60 mb-1">Zahlung erhalten</p>
            <p className="text-4xl font-bold mb-2">80,00 &euro;</p>

            <div className="flex items-center gap-2 text-emerald-400 text-sm mb-6">
              <span className="w-2 h-2 bg-emerald-400 rounded-full" />
              <span>Erfolgreich via Tap to Pay</span>
            </div>

            {/* Auto-generated invoice hint */}
            <div className="w-full bg-white/10 rounded-xl p-4 text-left">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-8 h-8 rounded-lg bg-primary/30 flex items-center justify-center text-xs">
                  &#128196;
                </div>
                <div>
                  <p className="text-sm font-medium">Rechnung #2026-0047</p>
                  <p className="text-xs text-white/50">Automatisch erstellt</p>
                </div>
              </div>
              <div className="space-y-1.5 text-xs text-white/60">
                <div className="flex justify-between">
                  <span>Krankengymnastik (45 Min)</span>
                  <span>45,00 &euro;</span>
                </div>
                <div className="flex justify-between">
                  <span>Manuelle Therapie (30 Min)</span>
                  <span>35,00 &euro;</span>
                </div>
                <div className="flex justify-between pt-1.5 border-t border-white/10 font-medium text-white/80">
                  <span>Gesamt</span>
                  <span>80,00 &euro;</span>
                </div>
              </div>
            </div>

            {/* DATEV hint */}
            <p className="text-xs text-white/40 mt-4">
              Automatisch im DATEV-Export f&uuml;r deinen Steuerberater
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
