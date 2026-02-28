'use client';

/**
 * ComparisonSection - Competitive advantage showcase
 * "Was macht payments.mojo einzigartig?"
 */

const CheckIcon = () => (
  <svg className="w-5 h-5 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
  </svg>
);

export function ComparisonSection() {
  return (
    <section className="relative z-10 py-20 px-4 sm:px-6 lg:px-8 bg-gradient-to-br from-slate-50 to-white dark:from-slate-900 dark:to-slate-950">
      <div className="container mx-auto max-w-6xl">
        <div className="text-center mb-16">
          <h2 className="text-3xl sm:text-4xl font-bold mb-4 text-foreground">
            Was macht <span className="text-primary">payments.mojo</span> einzigartig?
          </h2>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto">
            Die einzige Lösung, die Handyzahlung, deutsche Buchhaltung und Übersicht in einem vereint
          </p>
        </div>

        {/* Die 3-in-1-Kombination */}
        <div className="mb-16">
          <div className="grid md:grid-cols-3 gap-6 mb-12">
            <FeatureHighlight emoji="📱" title="Handyzahlung" description="Zahlungen direkt am Smartphone annehmen – ohne extra Gerät" />
            <FeatureHighlight emoji="📊" title="Deutsche Buchhaltung" description="Automatischer Export für deinen Steuerberater – DATEV-konform" />
            <FeatureHighlight emoji="📈" title="Zentrale Übersicht" description="Alle Zahlungen an einem Ort – mit Statistiken und Auswertungen" />
          </div>

          <div className="p-8 rounded-3xl bg-gradient-to-br from-primary/10 via-primary/5 to-white border-2 border-primary/30 text-center shadow-lg">
            <p className="text-2xl sm:text-3xl font-bold text-foreground mb-2">
              Diese Kombination bietet <span className="text-primary">kein anderer Anbieter</span>
            </p>
            <p className="text-lg text-muted-foreground">
              Weder SumUp, Square noch Stripe kombinieren Handyzahlung mit deutscher Buchhaltung
            </p>
          </div>
        </div>

        {/* Comparison Table - Simplified */}
        <ComparisonTable />
      </div>
    </section>
  );
}

function FeatureHighlight({ emoji, title, description }: { emoji: string; title: string; description: string }) {
  return (
    <div className="p-8 rounded-2xl bg-white dark:bg-slate-800 border-2 border-primary/20 shadow-lg text-center hover:border-primary/40 transition-all">
      <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
        <span className="text-3xl">{emoji}</span>
      </div>
      <h3 className="text-xl font-bold text-foreground mb-2">{title}</h3>
      <p className="text-muted-foreground">{description}</p>
    </div>
  );
}

function ComparisonTable() {
  const features = [
    { name: 'Zahlung am Handy', mojo: true, sumup: true, square: true, stripe: true },
    { name: 'Deutsche Buchhaltung (DATEV)', mojo: true, sumup: false, square: false, stripe: false },
    { name: 'Zentrale Übersicht & Statistiken', mojo: true, sumup: false, square: 'partial', stripe: 'partial' },
    { name: 'Shop-Integration', mojo: true, sumup: false, square: 'partial', stripe: true },
    { name: 'Automatische Rechnungen', mojo: true, sumup: false, square: false, stripe: false },
    { name: 'Keine Hardware nötig', mojo: true, sumup: false, square: true, stripe: true },
  ];

  return (
    <div className="mb-12">
      <h3 className="text-2xl font-bold text-center mb-8 text-foreground">Der direkte Vergleich</h3>
      
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-border shadow-xl overflow-hidden">
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-slate-50 border-b-2 border-border">
                <th className="px-6 py-4 text-left font-semibold text-foreground">Was du brauchst</th>
                <th className="px-6 py-4 text-center font-semibold text-primary text-lg">payments.mojo</th>
                <th className="px-6 py-4 text-center font-semibold text-muted-foreground">SumUp</th>
                <th className="px-6 py-4 text-center font-semibold text-muted-foreground">Square</th>
                <th className="px-6 py-4 text-center font-semibold text-muted-foreground">Stripe</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {features.map((feature, idx) => (
                <tr key={idx} className="hover:bg-slate-50">
                  <td className="px-6 py-4 font-medium text-foreground">{feature.name}</td>
                  <td className="px-6 py-4 text-center"><StatusIcon status={feature.mojo} /></td>
                  <td className="px-6 py-4 text-center"><StatusIcon status={feature.sumup} /></td>
                  <td className="px-6 py-4 text-center"><StatusIcon status={feature.square} /></td>
                  <td className="px-6 py-4 text-center"><StatusIcon status={feature.stripe} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Version */}
        <div className="md:hidden p-4 space-y-4">
          {features.map((feature, idx) => (
            <div key={idx} className="p-4 rounded-xl bg-slate-50">
              <p className="font-medium text-foreground mb-3">{feature.name}</p>
              <div className="grid grid-cols-4 gap-2 text-center text-sm">
                <div>
                  <p className="text-primary font-semibold mb-1">mojo</p>
                  <StatusIcon status={feature.mojo} />
                </div>
                <div>
                  <p className="text-muted-foreground mb-1">SumUp</p>
                  <StatusIcon status={feature.sumup} />
                </div>
                <div>
                  <p className="text-muted-foreground mb-1">Square</p>
                  <StatusIcon status={feature.square} />
                </div>
                <div>
                  <p className="text-muted-foreground mb-1">Stripe</p>
                  <StatusIcon status={feature.stripe} />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function StatusIcon({ status }: { status: boolean | string }) {
  if (status === true) {
    return (
      <div className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-emerald-100">
        <CheckIcon />
      </div>
    );
  }
  if (status === 'partial') {
    return (
      <div className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-yellow-100">
        <span className="text-yellow-600 text-xs">⚠</span>
      </div>
    );
  }
  return (
    <div className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-red-100">
      <span className="text-red-600 font-bold">✗</span>
    </div>
  );
}
