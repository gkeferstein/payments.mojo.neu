'use client';

/**
 * CTASection - Final call to action
 */

import { useRouter } from 'next/navigation';

const ArrowIcon = () => (
  <svg className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
  </svg>
);

export function CTASection() {
  const router = useRouter();

  return (
    <section className="relative z-10 py-24 px-4 sm:px-6 lg:px-8 bg-gradient-to-br from-primary/5 via-white to-primary/10">
      <div className="container mx-auto max-w-4xl text-center">
        <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold mb-6 text-foreground">
          Bereit, deine Finanzen in den Griff zu bekommen?
        </h2>
        <p className="text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
          Starte jetzt kostenlos und überzeug dich selbst.
        </p>
        
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-8">
          <button
            onClick={() => router.push('/sign-up')}
            className="group inline-flex items-center justify-center px-10 py-4 text-lg font-semibold rounded-xl bg-primary text-white hover:bg-primary/90 shadow-xl shadow-primary/30 hover:shadow-2xl transition-all w-full sm:w-auto"
          >
            Jetzt kostenlos starten
            <ArrowIcon />
          </button>
        </div>

        <div className="flex flex-wrap justify-center gap-6 text-sm text-muted-foreground">
          <span>✓ Keine Kreditkarte</span>
          <span>✓ In 3 Minuten startklar</span>
          <span>✓ Jederzeit kündbar</span>
        </div>
      </div>
    </section>
  );
}
