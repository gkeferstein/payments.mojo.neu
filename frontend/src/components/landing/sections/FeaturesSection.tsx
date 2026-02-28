'use client';

/**
 * FeaturesSection - Core features showcase
 * "So bekommst du die Kontrolle zurück"
 */

// Feature Card
function FeatureCard({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return (
    <div className="relative p-6 rounded-2xl border border-border bg-card hover:border-primary/30 hover:shadow-lg transition-all group">
      <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mb-4 text-primary group-hover:scale-110 transition-transform">
        {icon}
      </div>
      <h3 className="text-lg font-semibold mb-2 text-foreground">{title}</h3>
      <p className="text-muted-foreground text-sm">{description}</p>
    </div>
  );
}

export function FeaturesSection() {
  return (
    <section id="features" className="relative z-10 py-20 px-4 sm:px-6 lg:px-8">
      <div className="container mx-auto max-w-5xl">
        <div className="text-center mb-16">
          <h2 className="text-3xl sm:text-4xl font-bold mb-4 text-foreground">
            So bekommst du die <span className="text-primary">Kontrolle zurück</span>
          </h2>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            payments.mojo vereint alles in einer übersichtlichen Plattform – automatisch und einfach.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          <FeatureCard
            icon={<PhoneIcon />}
            title="Zahlungen überall"
            description="Kartenzahlung per Handy, im Shop, am POS – alle Kanäle fließen automatisch zusammen."
          />
          <FeatureCard
            icon={<DocumentIcon />}
            title="Rechnungen automatisch"
            description="Jede Zahlung wird zur Rechnung – GoBD-konform, nummeriert, versandfertig."
          />
          <FeatureCard
            icon={<ChartIcon />}
            title="Überblick behalten"
            description="Dashboard zeigt Einnahmen, Kanäle und was du für Steuern zurücklegen solltest."
          />
        </div>
      </div>
    </section>
  );
}

const PhoneIcon = () => (
  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
  </svg>
);

const DocumentIcon = () => (
  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
  </svg>
);

const ChartIcon = () => (
  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
  </svg>
);
