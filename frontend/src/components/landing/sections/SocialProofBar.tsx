'use client';

// Stats Counter
function StatCard({ value, label, suffix = '' }: { value: string; label: string; suffix?: string }) {
  return (
    <div className="text-center" role="listitem">
      <div className="text-3xl sm:text-4xl font-bold text-primary">{value}{suffix}</div>
      <div className="text-sm text-muted-foreground mt-1">{label}</div>
    </div>
  );
}

export function SocialProofBar() {
  return (
    <section 
      className="relative z-10 py-12 px-4 sm:px-6 lg:px-8 bg-card border-y border-border"
      aria-label="Erfolgsstatistiken"
    >
      <div className="container mx-auto max-w-5xl">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8" role="list" aria-label="Statistiken">
          <StatCard value="3" suffix=" Min" label="Setup-Zeit" />
          <StatCard value="0" suffix="€" label="Grundgebühr" />
          <StatCard value="3,9" suffix="%" label="pro Transaktion" />
          <StatCard value="100" suffix="%" label="DSGVO & GoBD konform" />
        </div>
      </div>
    </section>
  );
}
