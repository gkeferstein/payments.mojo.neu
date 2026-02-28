/**
 * Steuerberater Landing Page
 * 
 * Emotionale, conversion-optimierte Landingpage für Steuerberater.
 * Fokus: "Weniger Arbeit, Mehr Geld, Mehr Zeit"
 * 
 * Klare Value Proposition:
 * - Automatisierte, fehlerfreie Daten
 * - Revenue-Share von 10-20%
 * - DATEV-Export mit einem Klick
 */

'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CreditCard } from 'lucide-react';
import { LandingNavigation } from '@/components/landing/LandingNavigation';
import { WaitlistModal } from '@/components/waitlist/WaitlistModal';
import { isWaitlistEnabled } from '@/lib/waitlist';
import { useRegistrationStatus } from '@/hooks/useRegistrationStatus';

// SVG Icons
const Icons = {
  Check: ({ className }: { className?: string }) => (
    <svg className={className || "w-4 h-4 text-emerald-600 flex-shrink-0"} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
    </svg>
  ),
  ArrowRight: () => (
    <svg className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
    </svg>
  ),
  Clock: ({ className }: { className?: string }) => (
    <svg className={className || "w-6 h-6"} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
  Euro: ({ className }: { className?: string }) => (
    <svg className={className || "w-6 h-6"} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.121 15.536c-1.171 1.952-3.07 1.952-4.242 0-1.172-1.953-1.172-5.119 0-7.072 1.171-1.952 3.07-1.952 4.242 0M8 10.5h4m-4 3h4m9-1.5a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
  Zap: ({ className }: { className?: string }) => (
    <svg className={className || "w-6 h-6"} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
    </svg>
  ),
  Shield: ({ className }: { className?: string }) => (
    <svg className={className || "w-6 h-6"} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
    </svg>
  ),
  FileText: ({ className }: { className?: string }) => (
    <svg className={className || "w-6 h-6"} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
  ),
  Users: ({ className }: { className?: string }) => (
    <svg className={className || "w-6 h-6"} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
    </svg>
  ),
  TrendingUp: ({ className }: { className?: string }) => (
    <svg className={className || "w-6 h-6"} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
    </svg>
  ),
  Star: () => (
    <svg className="w-4 h-4 fill-amber-400 text-amber-400" viewBox="0 0 24 24">
      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
    </svg>
  ),
  Quote: () => (
    <svg className="w-8 h-8 text-primary/20" fill="currentColor" viewBox="0 0 24 24">
      <path d="M14.017 21v-7.391c0-5.704 3.731-9.57 8.983-10.609l.995 2.151c-2.432.917-3.995 3.638-3.995 5.849h4v10h-9.983zm-14.017 0v-7.391c0-5.704 3.748-9.57 9-10.609l.996 2.151c-2.433.917-3.996 3.638-3.996 5.849h3.983v10h-9.983z" />
    </svg>
  ),
};

// Payments.mojo Logo - wie bei campus.mojo
function PaymentsMojoLogo() {
  return (
    <div className="flex items-center gap-2">
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#66dd99]">
        <CreditCard className="h-5 w-5 text-black" />
      </div>
      <span className="text-sm font-bold tracking-widest uppercase opacity-80">payments.mojo</span>
    </div>
  );
}

// Testimonial Card
function TestimonialCard({ quote, author, role, location }: { quote: string; author: string; role: string; location: string }) {
  return (
    <div className="p-6 rounded-2xl border border-border bg-white shadow-sm hover:shadow-md transition-shadow">
      <div className="flex gap-1 mb-4">
        {[...Array(5)].map((_, i) => <Icons.Star key={i} />)}
      </div>
      <Icons.Quote />
      <p className="text-base text-foreground/80 mb-6 mt-3 leading-relaxed">{quote}</p>
      <div className="flex items-center gap-3 pt-4 border-t border-border">
        <div className="w-11 h-11 rounded-full bg-gradient-to-br from-primary/30 to-primary/10 flex items-center justify-center text-primary font-semibold">
          {author.charAt(0)}
        </div>
        <div>
          <p className="font-semibold text-foreground">{author}</p>
          <p className="text-sm text-muted-foreground">{role}, {location}</p>
        </div>
      </div>
    </div>
  );
}

// Feature Card
function FeatureCard({ icon, title, description, highlight }: { icon: React.ReactNode; title: string; description: string; highlight?: boolean }) {
  return (
    <div className={`relative p-6 rounded-2xl border ${highlight ? 'border-primary/30 bg-primary/5' : 'border-border bg-white'} hover:border-primary/30 hover:shadow-lg transition-all group`}>
      <div className={`w-12 h-12 rounded-xl ${highlight ? 'bg-primary/20' : 'bg-primary/10'} flex items-center justify-center mb-4 text-primary group-hover:scale-110 transition-transform`}>
        {icon}
      </div>
      <h3 className="text-lg font-semibold mb-2 text-foreground">{title}</h3>
      <p className="text-muted-foreground leading-relaxed">{description}</p>
    </div>
  );
}

// Revenue Calculation Card - Interaktiv
function RevenueCalculationCard() {
  const [numClients, setNumClients] = useState(30);
  const [revenuePerClient, setRevenuePerClient] = useState(5000);
  const [transactionsPerClient, setTransactionsPerClient] = useState(50);

  // Berechne Tier basierend auf Anzahl Mandanten
  const getTier = (clients: number) => {
    if (clients >= 21) return { name: 'Gold', share: 0.20 };
    if (clients >= 6) return { name: 'Silver', share: 0.15 };
    return { name: 'Bronze', share: 0.10 };
  };

  const tier = getTier(numClients);

  // Berechnung
  // Platform-Fee: 3.9% vom Umsatz + 0.50€ pro Transaktion
  const platformFeePerClient = (revenuePerClient * 0.039) + (transactionsPerClient * 0.50);
  const revenueSharePerClient = platformFeePerClient * tier.share;
  const totalMonthlyRevenue = revenueSharePerClient * numClients;
  const totalYearlyRevenue = totalMonthlyRevenue * 12;

  return (
    <div className="p-8 rounded-2xl border-2 border-primary/30 bg-gradient-to-br from-primary/10 via-primary/5 to-transparent">
      <div className="flex items-center gap-3 mb-6">
        <div className="p-3 rounded-xl bg-primary/20">
          <Icons.Euro className="h-8 w-8 text-primary" />
        </div>
        <div>
          <h3 className="text-2xl font-bold text-foreground">Ihr zusätzliches Einkommen berechnen</h3>
          <p className="text-muted-foreground">Passen Sie die Werte an Ihre Situation an</p>
        </div>
      </div>

      <div className="space-y-6">
        {/* Inputs */}
        <div className="bg-white/50 rounded-xl p-6 border border-primary/20">
          <h4 className="font-semibold text-lg mb-4 text-foreground">Ihre Eingaben:</h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm text-muted-foreground mb-2">
                Anzahl Mandanten
              </label>
              <input
                type="number"
                min="1"
                max="1000"
                value={numClients}
                onChange={(e) => setNumClients(Math.max(1, parseInt(e.target.value) || 1))}
                className="w-full px-4 py-2 rounded-lg border border-primary/20 bg-white text-2xl font-bold text-primary focus:outline-none focus:ring-2 focus:ring-primary/50"
              />
            </div>
            <div>
              <label className="block text-sm text-muted-foreground mb-2">
                Umsatz pro Mandant (€/Monat)
              </label>
              <input
                type="number"
                min="0"
                step="100"
                value={revenuePerClient}
                onChange={(e) => setRevenuePerClient(Math.max(0, parseFloat(e.target.value) || 0))}
                className="w-full px-4 py-2 rounded-lg border border-primary/20 bg-white text-2xl font-bold text-primary focus:outline-none focus:ring-2 focus:ring-primary/50"
              />
            </div>
            <div>
              <label className="block text-sm text-muted-foreground mb-2">
                Transaktionen pro Mandant (pro Monat)
              </label>
              <input
                type="number"
                min="0"
                value={transactionsPerClient}
                onChange={(e) => setTransactionsPerClient(Math.max(0, parseInt(e.target.value) || 0))}
                className="w-full px-4 py-2 rounded-lg border border-primary/20 bg-white text-2xl font-bold text-primary focus:outline-none focus:ring-2 focus:ring-primary/50"
              />
            </div>
          </div>
        </div>

        {/* Szenario */}
        <div className="bg-white/50 rounded-xl p-6 border border-primary/20">
          <h4 className="font-semibold text-lg mb-4 text-foreground">Ihr Szenario:</h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Anzahl Mandanten</p>
              <p className="text-2xl font-bold text-primary">{numClients}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Partner-Tier</p>
              <p className="text-2xl font-bold text-primary">{tier.name}</p>
              <p className="text-xs text-muted-foreground">({(tier.share * 100).toFixed(0)}% Revenue-Share)</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Durchschnitt pro Mandant</p>
              <p className="text-2xl font-bold text-primary">{revenuePerClient.toLocaleString('de-DE')}€</p>
              <p className="text-xs text-muted-foreground">Umsatz/Monat</p>
            </div>
          </div>
        </div>

        {/* Berechnung */}
        <div className="bg-white/50 rounded-xl p-6 border border-primary/20">
          <h4 className="font-semibold text-lg mb-4 text-foreground">Berechnung pro Mandant:</h4>
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">Monatlicher Umsatz</span>
              <span className="font-semibold">{revenuePerClient.toLocaleString('de-DE')}€</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">Platform-Fee (3,9% + 0,50€ pro Transaktion)</span>
              <span className="font-semibold">{platformFeePerClient.toFixed(2).replace('.', ',')}€</span>
            </div>
            <div className="flex justify-between items-center pt-2 border-t border-border">
              <span className="text-muted-foreground">Ihr Revenue-Share ({(tier.share * 100).toFixed(0)}%)</span>
              <span className="text-xl font-bold text-primary">{revenueSharePerClient.toFixed(2).replace('.', ',')}€</span>
            </div>
          </div>
        </div>

        {/* Ergebnis */}
        <div className="bg-primary/20 rounded-xl p-6 border-2 border-primary/40">
          <div className="text-center">
            <p className="text-sm text-muted-foreground mb-2">Ihr zusätzliches Einkommen</p>
            <p className="text-5xl font-bold text-primary mb-2">{totalMonthlyRevenue.toFixed(2).replace('.', ',')}€</p>
            <p className="text-lg text-muted-foreground mb-4">pro Monat</p>
            <div className="pt-4 border-t border-primary/30">
              <p className="text-2xl font-bold text-foreground">{totalYearlyRevenue.toFixed(2).replace('.', ',')}€</p>
              <p className="text-sm text-muted-foreground">pro Jahr</p>
            </div>
          </div>
        </div>

        {/* Emotionaler & Faktischer Wert */}
        <div className="bg-gradient-to-br from-primary/10 to-primary/5 border-2 border-primary/30 rounded-xl p-6">
          <div className="flex items-start gap-4">
            <div className="flex-shrink-0">
              <div className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center">
                <Icons.Zap className="h-6 w-6 text-primary" />
              </div>
            </div>
            <div className="flex-1">
              <h4 className="font-bold text-lg text-foreground mb-3">
                Das Beste daran? Alles läuft komplett automatisch.
              </h4>
              <div className="space-y-3 text-sm text-foreground/90">
                <p>
                  <strong className="text-primary">Weniger Arbeit:</strong> Ihre Mandanten aktivieren einfach einen Toggle – 
                  Sie erhalten jeden Monat automatisch Report + DATEV-File per E-Mail. 
                  <span className="font-semibold"> 1-Klick-DATEV-Export</span> spart Ihnen Stunden pro Woche.
                </p>
                <p>
                  <strong className="text-primary">Mehr Geld:</strong> Dieses zusätzliche Einkommen von{' '}
                  <span className="font-bold text-primary">{totalMonthlyRevenue.toFixed(2).replace('.', ',')}€ pro Monat</span> 
                  {' '}fließt automatisch auf Ihr Konto – ohne dass Sie etwas tun müssen. 
                  Revenue-Share wird monatlich berechnet und via Stripe Connect ausgezahlt.
                </p>
                <p className="pt-2 border-t border-primary/20">
                  <strong className="text-primary">Mehr Zeit:</strong> Weniger manuelle Arbeit + zusätzliches Einkommen = 
                  <span className="font-semibold"> Mehr Zeit für alles, was Ihnen im Leben wichtig ist.</span> 
                  Ihre Familie, Ihre Hobbys, Ihre Leidenschaften – oder einfach mehr Entspannung.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SteuerberaterLandingPage() {
  const router = useRouter();
  const { isOpen } = useRegistrationStatus();
  const [showWaitlist, setShowWaitlist] = useState(false);
  const [waitlistEnabled, setWaitlistEnabled] = useState<boolean>(true); // Default: true

  // Prüfe Waitlist-Status beim Laden
  useEffect(() => {
    isWaitlistEnabled().then(setWaitlistEnabled);
  }, []);

  const handleGetStarted = async () => {
    if (isOpen) {
      router.push('/sign-up');
    } else {
      // Nur Waitlist anzeigen, wenn sie aktiviert ist
      const waitlistActive = await isWaitlistEnabled();
      if (waitlistActive) {
        setShowWaitlist(true);
      } else {
        // Waitlist deaktiviert → Fehlermeldung oder alternative Aktion
        alert('Registrierung ist derzeit nicht möglich. Bitte versuche es später erneut.');
      }
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-white via-primary/5 to-white">
      {/* Navigation */}
      <LandingNavigation />

      {/* Hero Section */}
      <section className="relative py-20 px-4 sm:px-6 lg:px-8 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-primary/5" />
        <div className="container mx-auto max-w-6xl relative z-10">
          <div className="text-center max-w-4xl mx-auto">
            {/* Badge */}
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 text-primary text-sm font-medium mb-6">
              <Icons.Shield className="h-4 w-4" />
              Exklusiv für Steuerberater
            </div>

            {/* Headline */}
            <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold mb-6 leading-tight">
              <span className="text-foreground">Weniger Arbeit.</span>{' '}
              <span className="mojo-text-gradient-primary">Mehr Geld.</span>{' '}
              <span className="text-foreground">Mehr Zeit.</span>
            </h1>

            <p className="text-xl sm:text-2xl text-muted-foreground mb-8 leading-relaxed max-w-3xl mx-auto">
              Empfehlen Sie payments.mojo an Ihre Mandanten und verdienen Sie 
              <span className="font-semibold text-foreground"> 10-20% Revenue-Share</span> – 
              ohne zusätzliche Arbeit.
            </p>

            {/* CTA Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12">
              <button
                onClick={handleGetStarted}
                className="group px-8 py-4 bg-primary text-white rounded-xl font-semibold text-lg hover:bg-primary/90 transition-all shadow-lg hover:shadow-xl flex items-center"
              >
                Jetzt Partner werden
                <Icons.ArrowRight />
              </button>
              <Link
                href="#features"
                className="px-8 py-4 bg-white border-2 border-primary/30 text-primary rounded-xl font-semibold text-lg hover:bg-primary/5 transition-all flex items-center"
              >
                Mehr erfahren
              </Link>
            </div>

            {/* Trust Indicators */}
            <div className="flex flex-wrap items-center justify-center gap-8 text-sm text-muted-foreground">
              <div className="flex items-center gap-2">
                <Icons.Check className="text-emerald-600" />
                <span>GoBD-konform</span>
              </div>
              <div className="flex items-center gap-2">
                <Icons.Check className="text-emerald-600" />
                <span>DSGVO-konform</span>
              </div>
              <div className="flex items-center gap-2">
                <Icons.Check className="text-emerald-600" />
                <span>DATEV-Export</span>
              </div>
              <div className="flex items-center gap-2">
                <Icons.Check className="text-emerald-600" />
                <span>Automatische Auszahlung</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Value Props - 3 Säulen */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-white">
        <div className="container mx-auto max-w-6xl">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Weniger Arbeit */}
            <div className="text-center p-8 rounded-2xl border-2 border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
              <div className="inline-flex p-4 rounded-full bg-primary/10 mb-6">
                <Icons.Zap className="h-8 w-8 text-primary" />
              </div>
              <h3 className="text-2xl font-bold mb-4 text-foreground">Weniger Arbeit</h3>
              <p className="text-muted-foreground leading-relaxed mb-6">
                Automatisierte, fehlerfreie Daten. DATEV-Export mit einem Klick. 
                Keine manuelle Datenaufbereitung mehr.
              </p>
              <ul className="text-left space-y-2 text-sm text-muted-foreground">
                <li className="flex items-start gap-2">
                  <Icons.Check className="text-emerald-600 mt-0.5" />
                  <span>Automatische monatliche Zustellung</span>
                </li>
                <li className="flex items-start gap-2">
                  <Icons.Check className="text-emerald-600 mt-0.5" />
                  <span>93% weniger Buchhaltungsfehler</span>
                </li>
                <li className="flex items-start gap-2">
                  <Icons.Check className="text-emerald-600 mt-0.5" />
                  <span>1-Klick DATEV-Export</span>
                </li>
                <li className="flex items-start gap-2">
                  <Icons.Check className="text-emerald-600 mt-0.5" />
                  <span>Automatische Datenaufbereitung</span>
                </li>
                <li className="flex items-start gap-2">
                  <Icons.Check className="text-emerald-600 mt-0.5" />
                  <span>Bulk-Export für mehrere Mandanten</span>
                </li>
              </ul>
            </div>

            {/* Mehr Geld */}
            <div className="text-center p-8 rounded-2xl border-2 border-primary/30 bg-gradient-to-br from-primary/10 to-transparent relative">
              <div className="absolute -top-4 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-primary text-white text-sm font-medium">
                Beliebte Wahl
              </div>
              <div className="inline-flex p-4 rounded-full bg-primary/20 mb-6">
                <Icons.Euro className="h-8 w-8 text-primary" />
              </div>
              <h3 className="text-2xl font-bold mb-4 text-foreground">Mehr Geld</h3>
              <p className="text-muted-foreground leading-relaxed mb-6">
                Passives Einkommen durch Revenue-Share. 10-20% der Transaktionsgebühren 
                fließen direkt an Sie.
              </p>
              <ul className="text-left space-y-2 text-sm text-muted-foreground">
                <li className="flex items-start gap-2">
                  <Icons.Check className="text-emerald-600 mt-0.5" />
                  <span>10-20% Revenue-Share</span>
                </li>
                <li className="flex items-start gap-2">
                  <Icons.Check className="text-emerald-600 mt-0.5" />
                  <span>Automatische monatliche Auszahlung</span>
                </li>
                <li className="flex items-start gap-2">
                  <Icons.Check className="text-emerald-600 mt-0.5" />
                  <span>Mehr Mandanten = Mehr Revenue-Share</span>
                </li>
                <li className="flex items-start gap-2">
                  <Icons.Check className="text-emerald-600 mt-0.5" />
                  <span>Transparente Abrechnung</span>
                </li>
              </ul>
            </div>

            {/* Mehr Zeit */}
            <div className="text-center p-8 rounded-2xl border-2 border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
              <div className="inline-flex p-4 rounded-full bg-primary/10 mb-6">
                <Icons.Clock className="h-8 w-8 text-primary" />
              </div>
              <h3 className="text-2xl font-bold mb-4 text-foreground">Mehr Zeit</h3>
              <p className="text-muted-foreground leading-relaxed mb-6">
                5 Stunden pro Monat gespart. Mehr Zeit für Ihre Mandanten und 
                strategische Beratung.
              </p>
              <ul className="text-left space-y-2 text-sm text-muted-foreground">
                <li className="flex items-start gap-2">
                  <Icons.Check className="text-emerald-600 mt-0.5" />
                  <span>5 Stunden/Monat Zeitersparnis</span>
                </li>
                <li className="flex items-start gap-2">
                  <Icons.Check className="text-emerald-600 mt-0.5" />
                  <span>Automatisches Onboarding</span>
                </li>
                <li className="flex items-start gap-2">
                  <Icons.Check className="text-emerald-600 mt-0.5" />
                  <span>1-Click-Einladung für Mandanten</span>
                </li>
                <li className="flex items-start gap-2">
                  <Icons.Check className="text-emerald-600 mt-0.5" />
                  <span>Zentrales Partner-Portal</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Revenue Calculation */}
      <section id="revenue" className="py-20 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-white to-primary/5">
        <div className="container mx-auto max-w-4xl">
          <div className="text-center mb-12">
            <h2 className="text-4xl font-bold mb-4 text-foreground">
              So viel können Sie zusätzlich verdienen
            </h2>
            <p className="text-xl text-muted-foreground">
              Realistische Beispielrechnung basierend auf durchschnittlichen Mandanten
            </p>
          </div>
          <RevenueCalculationCard />
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-20 px-4 sm:px-6 lg:px-8 bg-white">
        <div className="container mx-auto max-w-6xl">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold mb-4 text-foreground">
              Alles, was Sie brauchen
            </h2>
            <p className="text-xl text-muted-foreground">
              Professionelles Partner-Portal mit allen Tools für moderne Steuerberater
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <FeatureCard
              icon={<Icons.Users />}
              title="Multi-Mandanten-Dashboard"
              description="Alle Ihre Mandanten auf einen Blick. Übersichtliche Verwaltung, schneller Zugriff auf alle Daten."
            />
            <FeatureCard
              icon={<Icons.Zap />}
              title="Automatische monatliche Zustellung"
              description="Ihre Mandanten aktivieren einfach einen Toggle – Sie erhalten jeden Monat automatisch Report + DATEV-File per E-Mail. Keine manuelle Arbeit mehr!"
              highlight
            />
            <FeatureCard
              icon={<Icons.FileText />}
              title="1-Klick DATEV-Export"
              description="Exportieren Sie alle Mandanten-Daten mit einem Klick. GoBD-konform und fertig für DATEV."
            />
            <FeatureCard
              icon={<Icons.TrendingUp />}
              title="Revenue-Share-Dashboard"
              description="Transparente Übersicht über alle Einnahmen. Automatische Berechnung und Auszahlung."
            />
            <FeatureCard
              icon={<Icons.Zap />}
              title="1-Click-Einladung"
              description="Laden Sie Mandanten mit einem Klick ein. Automatisches Onboarding – keine manuelle Arbeit."
            />
            <FeatureCard
              icon={<Icons.Shield />}
              title="GoBD & DSGVO-konform"
              description="Revisionssichere Audit-Logs, vollständige Compliance-Reports. Alles dokumentiert."
            />
            <FeatureCard
              icon={<Icons.Euro />}
              title="Stripe Connect Integration"
              description="Automatische monatliche Auszahlungen direkt auf Ihr Konto. Keine manuelle Abrechnung."
            />
          </div>
        </div>
      </section>

      {/* Tier System */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-primary/5 to-white">
        <div className="container mx-auto max-w-6xl">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold mb-4 text-foreground">
              Drei Partner-Tiers – je mehr Mandanten, desto mehr Revenue-Share
            </h2>
            <p className="text-xl text-muted-foreground">
              Automatisches Upgrade bei Erreichen der Schwellenwerte
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Bronze */}
            <div className="p-8 rounded-2xl border-2 border-amber-200 bg-gradient-to-br from-amber-50 to-white">
              <div className="text-center mb-6">
                <div className="inline-flex px-4 py-2 rounded-full bg-amber-100 text-amber-700 text-sm font-medium mb-4">
                  Bronze
                </div>
                <h3 className="text-3xl font-bold text-foreground mb-2">10%</h3>
                <p className="text-muted-foreground">Revenue-Share</p>
              </div>
              <ul className="space-y-3 mb-6">
                <li className="flex items-start gap-2">
                  <Icons.Check className="text-emerald-600 mt-0.5" />
                  <span className="text-sm">1-5 Mandanten</span>
                </li>
                <li className="flex items-start gap-2">
                  <Icons.Check className="text-emerald-600 mt-0.5" />
                  <span className="text-sm">Partner-Portal</span>
                </li>
                <li className="flex items-start gap-2">
                  <Icons.Check className="text-emerald-600 mt-0.5" />
                  <span className="text-sm">DATEV-Export</span>
                </li>
                <li className="flex items-start gap-2">
                  <Icons.Check className="text-emerald-600 mt-0.5" />
                  <span className="text-sm">Stripe Connect</span>
                </li>
              </ul>
            </div>

            {/* Silver */}
            <div className="p-8 rounded-2xl border-2 border-slate-300 bg-gradient-to-br from-slate-50 to-white relative">
              <div className="absolute -top-4 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-slate-600 text-white text-sm font-medium">
                Beliebt
              </div>
              <div className="text-center mb-6">
                <div className="inline-flex px-4 py-2 rounded-full bg-slate-100 text-slate-700 text-sm font-medium mb-4">
                  Silver
                </div>
                <h3 className="text-3xl font-bold text-foreground mb-2">15%</h3>
                <p className="text-muted-foreground">Revenue-Share</p>
              </div>
              <ul className="space-y-3 mb-6">
                <li className="flex items-start gap-2">
                  <Icons.Check className="text-emerald-600 mt-0.5" />
                  <span className="text-sm">6-20 Mandanten</span>
                </li>
                <li className="flex items-start gap-2">
                  <Icons.Check className="text-emerald-600 mt-0.5" />
                  <span className="text-sm">Alles aus Bronze</span>
                </li>
                <li className="flex items-start gap-2">
                  <Icons.Check className="text-emerald-600 mt-0.5" />
                  <span className="text-sm">Bulk-Export</span>
                </li>
                <li className="flex items-start gap-2">
                  <Icons.Check className="text-emerald-600 mt-0.5" />
                  <span className="text-sm">Priority Support</span>
                </li>
              </ul>
            </div>

            {/* Gold */}
            <div className="p-8 rounded-2xl border-2 border-primary/30 bg-gradient-to-br from-primary/10 to-white relative">
              <div className="absolute -top-4 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-primary text-white text-sm font-medium">
                Premium
              </div>
              <div className="text-center mb-6">
                <div className="inline-flex px-4 py-2 rounded-full bg-primary/20 text-primary text-sm font-medium mb-4">
                  Gold
                </div>
                <h3 className="text-3xl font-bold text-foreground mb-2">20%</h3>
                <p className="text-muted-foreground">Revenue-Share</p>
              </div>
              <ul className="space-y-3 mb-6">
                <li className="flex items-start gap-2">
                  <Icons.Check className="text-emerald-600 mt-0.5" />
                  <span className="text-sm">21+ Mandanten</span>
                </li>
                <li className="flex items-start gap-2">
                  <Icons.Check className="text-emerald-600 mt-0.5" />
                  <span className="text-sm">Alles aus Silver</span>
                </li>
                <li className="flex items-start gap-2">
                  <Icons.Check className="text-emerald-600 mt-0.5" />
                  <span className="text-sm font-semibold">White-Label</span>
                </li>
                <li className="flex items-start gap-2">
                  <Icons.Check className="text-emerald-600 mt-0.5" />
                  <span className="text-sm">Dedicated Account Manager</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-white">
        <div className="container mx-auto max-w-6xl">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold mb-4 text-foreground">
              Was Steuerberater sagen
            </h2>
            <p className="text-xl text-muted-foreground">
              Echte Erfahrungen von Partnern
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <TestimonialCard
              quote="Endlich keine manuelle Datenaufbereitung mehr! DATEV-Export mit einem Klick – das spart mir Stunden pro Woche. Und das zusätzliche Einkommen durch Revenue-Share ist ein netter Bonus."
              author="Michael Schmidt"
              role="Steuerberater"
              location="München"
            />
            <TestimonialCard
              quote="Meine Mandanten lieben payments.mojo, und ich liebe die automatischen Exports. GoBD-konform, revisionssicher – genau was ich brauche. Die Revenue-Share ist das i-Tüpfelchen."
              author="Sarah Weber"
              role="Steuerberaterin"
              location="Berlin"
            />
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-gradient-to-br from-primary/10 via-primary/5 to-transparent">
        <div className="container mx-auto max-w-4xl text-center">
          <h2 className="text-4xl font-bold mb-6 text-foreground">
            Bereit, weniger zu arbeiten und mehr zu verdienen?
          </h2>
          <p className="text-xl text-muted-foreground mb-8">
            Werden Sie Partner und profitieren Sie von automatisierten Daten, 
            Revenue-Share und mehr Zeit für Ihre Mandanten.
          </p>
          <button
            onClick={handleGetStarted}
            className="group px-8 py-4 bg-primary text-white rounded-xl font-semibold text-lg hover:bg-primary/90 transition-all shadow-lg hover:shadow-xl flex items-center mx-auto"
          >
            Jetzt Partner werden
            <Icons.ArrowRight />
          </button>
          <p className="text-sm text-muted-foreground mt-4">
            Keine Kreditkarte erforderlich · Jederzeit kündbar
          </p>
        </div>
      </section>

      {/* Waitlist Modal */}
      {waitlistEnabled && showWaitlist && (
        <WaitlistModal
          isOpen={showWaitlist}
          onClose={() => setShowWaitlist(false)}
        />
      )}

      {/* Footer */}
      <footer className="py-12 px-4 sm:px-6 lg:px-8 border-t border-border bg-white">
        <div className="container mx-auto max-w-6xl">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <PaymentsMojoLogo />
              <p className="text-sm text-muted-foreground">
                © 2025 payments.mojo · Made with ❤️ in Germany
              </p>
            </div>
            <div className="flex gap-6 text-sm">
              <Link href="/agb" className="text-muted-foreground hover:text-foreground">
                AGB
              </Link>
              <Link href="/datenschutz" className="text-muted-foreground hover:text-foreground">
                Datenschutz
              </Link>
              <Link href="/impressum" className="text-muted-foreground hover:text-foreground">
                Impressum
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

