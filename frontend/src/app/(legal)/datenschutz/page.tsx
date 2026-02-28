/**
 * Datenschutz - Kombinierte DSGVO & Privacy Policy Seite
 * 
 * Vereint:
 * - Transparente DSGVO-Konformität (visuell)
 * - Rechtlich vollständige Datenschutzerklärung
 * - Direkte Links zu auth.mojo für Daten-Aktionen
 */

import Link from 'next/link';
import { Metadata } from 'next';
import { LandingNavigation } from '@/components/landing/LandingNavigation';

export const metadata: Metadata = {
  title: 'Datenschutz – payments.mojo',
  description: 'Datenschutzerklärung und DSGVO-Konformität für payments.mojo. Erfahre wie wir deine Daten schützen.',
};

// Icons
const ShieldIcon = () => (
  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
  </svg>
);

const LockIcon = () => (
  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
  </svg>
);

const CheckIcon = () => (
  <svg className="w-5 h-5 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
  </svg>
);

const UserIcon = () => (
  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
  </svg>
);

const ServerIcon = () => (
  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h14M5 12a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v4a2 2 0 01-2 2M5 12a2 2 0 00-2 2v4a2 2 0 002 2h14a2 2 0 002-2v-4a2 2 0 00-2-2m-2-4h.01M17 16h.01" />
  </svg>
);

const DocumentIcon = () => (
  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
  </svg>
);

const TrashIcon = () => (
  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
  </svg>
);

const DownloadIcon = () => (
  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
  </svg>
);

const EditIcon = () => (
  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
  </svg>
);

// AUTH.MOJO URL - zentrale Daten-Management-Seite
const AUTH_MOJO_DATA_URL = 'https://auth.mojo-institut.de/data';

export default function DatenschutzPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Navigation */}
      <LandingNavigation />

      {/* Hero */}
      <section className="relative py-16 px-4 sm:px-6 lg:px-8">
        <div className="container mx-auto max-w-4xl text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 text-primary text-sm font-medium mb-6">
            <ShieldIcon />
            <span>DSGVO-konform</span>
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold mb-6 text-foreground">
            Datenschutz<span className="text-primary">erklärung</span>
          </h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Transparenz ist uns wichtig. Hier erfährst du genau, wie wir deine Daten 
            verarbeiten und schützen.
          </p>
        </div>
      </section>

      {/* Compliance Score */}
      <section className="py-8 px-4 sm:px-6 lg:px-8 bg-card border-y border-border">
        <div className="container mx-auto max-w-4xl">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
            <div className="p-4">
              <div className="text-2xl font-bold text-primary mb-1">100%</div>
              <div className="text-xs text-muted-foreground">DSGVO-Konform</div>
            </div>
            <div className="p-4">
              <div className="text-2xl font-bold text-primary mb-1">🇩🇪</div>
              <div className="text-xs text-muted-foreground">Server in Deutschland</div>
            </div>
            <div className="p-4">
              <div className="text-2xl font-bold text-primary mb-1">0</div>
              <div className="text-xs text-muted-foreground">Marketing-Tracker</div>
            </div>
            <div className="p-4">
              <div className="text-2xl font-bold text-primary mb-1">TLS 1.3</div>
              <div className="text-xs text-muted-foreground">Verschlüsselung</div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main className="py-12 px-4 sm:px-6 lg:px-8">
        <div className="container mx-auto max-w-4xl space-y-16">
          
          {/* ═══════════════════════════════════════════════════════════════
              DEINE RECHTE - Mit direkten Links zu auth.mojo
              ═══════════════════════════════════════════════════════════════ */}
          <section>
            <h2 className="text-2xl font-bold mb-6 text-foreground flex items-center gap-3">
              <UserIcon />
              Deine Rechte – Sofort ausüben
            </h2>
            <p className="text-muted-foreground mb-6">
              Alle DSGVO-Rechte kannst du direkt über unser zentrales Datenportal bei auth.mojo ausüben.
            </p>
            <div className="grid md:grid-cols-2 gap-4">
              <RightCard
                icon={<DocumentIcon />}
                title="Auskunftsrecht (Art. 15)"
                description="Erfahre welche Daten wir über dich speichern und wie sie verarbeitet werden."
                action={{ label: 'Datenauskunft anfragen', href: AUTH_MOJO_DATA_URL, external: true }}
              />
              <RightCard
                icon={<EditIcon />}
                title="Berichtigungsrecht (Art. 16)"
                description="Korrigiere falsche oder unvollständige Daten in deinem Profil."
                action={{ label: 'Profil bearbeiten', href: 'https://auth.mojo-institut.de/profile', external: true }}
              />
              <RightCard
                icon={<DownloadIcon />}
                title="Datenübertragbarkeit (Art. 20)"
                description="Exportiere alle deine Daten im maschinenlesbaren JSON-Format."
                action={{ label: 'Daten exportieren', href: AUTH_MOJO_DATA_URL, external: true }}
              />
              <RightCard
                icon={<TrashIcon />}
                title="Löschungsrecht (Art. 17)"
                description="Lösche dein Konto und alle zugehörigen Daten dauerhaft."
                action={{ label: 'Konto löschen', href: AUTH_MOJO_DATA_URL, external: true }}
                variant="danger"
              />
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════════════════
              VERANTWORTLICHER
              ═══════════════════════════════════════════════════════════════ */}
          <section className="prose prose-slate max-w-none">
            <h2 className="text-2xl font-bold mb-4 text-foreground">1. Verantwortlicher</h2>
            <div className="bg-card p-6 rounded-xl border border-border">
              <p className="text-foreground font-semibold mb-2">MOJO GmbH</p>
              <p className="text-muted-foreground text-sm">
                Schloßstrasse 2<br />
                53773 Hennef<br />
                Deutschland
              </p>
              <p className="text-muted-foreground text-sm mt-4">
                <strong>Datenschutz-Kontakt:</strong><br />
                E-Mail: <a href="mailto:datenschutz@mojo-institut.de" className="text-primary hover:underline">datenschutz@mojo-institut.de</a>
              </p>
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════════════════
              WELCHE DATEN WIR SPEICHERN
              ═══════════════════════════════════════════════════════════════ */}
          <section>
            <h2 className="text-2xl font-bold mb-6 text-foreground flex items-center gap-3">
              <ServerIcon />
              2. Welche Daten wir speichern
            </h2>
            <div className="bg-card rounded-2xl border border-border overflow-hidden">
              <table className="w-full">
                <thead className="bg-muted border-b border-border">
                  <tr>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-foreground">Datenkategorie</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-foreground">Zweck</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-foreground">Rechtsgrundlage</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-foreground">Speicherdauer</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-sm">
                  <tr>
                    <td className="px-4 py-3 text-foreground">Kontodaten (E-Mail, Name)</td>
                    <td className="px-4 py-3 text-muted-foreground">Authentifizierung</td>
                    <td className="px-4 py-3 text-muted-foreground">Art. 6(1)(b)</td>
                    <td className="px-4 py-3 text-muted-foreground">Bis Löschung + 30 Tage</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 text-foreground">Unternehmensdaten</td>
                    <td className="px-4 py-3 text-muted-foreground">Rechnungsstellung</td>
                    <td className="px-4 py-3 text-muted-foreground">Art. 6(1)(b)</td>
                    <td className="px-4 py-3 text-muted-foreground">10 Jahre (gesetzlich)</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 text-foreground">Transaktionsdaten</td>
                    <td className="px-4 py-3 text-muted-foreground">Buchhaltung, GoBD</td>
                    <td className="px-4 py-3 text-muted-foreground">Art. 6(1)(c)</td>
                    <td className="px-4 py-3 text-muted-foreground">10 Jahre (gesetzlich)</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 text-foreground">UI-Präferenzen</td>
                    <td className="px-4 py-3 text-muted-foreground">Benutzerfreundlichkeit</td>
                    <td className="px-4 py-3 text-muted-foreground">Art. 6(1)(f)</td>
                    <td className="px-4 py-3 text-muted-foreground">Browser-Session</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 text-foreground">Server-Logs</td>
                    <td className="px-4 py-3 text-muted-foreground">Sicherheit & Debugging</td>
                    <td className="px-4 py-3 text-muted-foreground">Art. 6(1)(f)</td>
                    <td className="px-4 py-3 text-muted-foreground">90 Tage</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════════════════
              TECHNISCHE SICHERHEIT
              ═══════════════════════════════════════════════════════════════ */}
          <section>
            <h2 className="text-2xl font-bold mb-6 text-foreground flex items-center gap-3">
              <LockIcon />
              3. Technische Sicherheitsmaßnahmen
            </h2>
            <div className="space-y-4">
              <SecurityFeature
                title="Verschlüsselung"
                description="Alle Daten werden mit modernsten Standards geschützt."
                checks={['TLS 1.3 für Übertragung', 'AES-256 für Speicherung', 'Sichere Key-Verwaltung']}
              />
              <SecurityFeature
                title="Server-Standort Deutschland"
                description="Unsere Server stehen bei Hetzner in Deutschland."
                checks={['Rechenzentrum Nürnberg', 'ISO 27001 zertifiziert', 'DSGVO-konformer Partner']}
              />
              <SecurityFeature
                title="Content Security Policy"
                description="Strenge CSP-Header schützen vor Angriffen."
                checks={['Keine eval() erlaubt', 'Strikte script-src', 'Frame-Schutz aktiviert']}
              />
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════════════════
              DRITTANBIETER
              ═══════════════════════════════════════════════════════════════ */}
          <section>
            <h2 className="text-2xl font-bold mb-6 text-foreground">4. Drittanbieter & Auftragsverarbeiter</h2>
            <div className="space-y-4">
              <ThirdPartyCard
                name="Stripe"
                purpose="Zahlungsabwicklung über Stripe Connect"
                location="EU (Irland)"
                privacy="https://stripe.com/de/privacy"
              />
              <ThirdPartyCard
                name="Clerk"
                purpose="Authentifizierung & Session-Management"
                location="USA (SCCs)"
                privacy="https://clerk.com/privacy"
              />
              <ThirdPartyCard
                name="auth.mojo"
                purpose="Zentrales Identity-Management für MOJO-Dienste"
                location="Deutschland"
                privacy="https://auth.mojo-institut.de/datenschutz"
              />
              <ThirdPartyCard
                name="Hetzner"
                purpose="Server-Hosting & Infrastruktur"
                location="Deutschland"
                privacy="https://www.hetzner.com/de/legal/privacy-policy"
              />
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════════════════
              DRITTLAND-TRANSFER
              ═══════════════════════════════════════════════════════════════ */}
          <section className="prose prose-slate max-w-none">
            <h2 className="text-2xl font-bold mb-4 text-foreground">5. Datenübermittlung in Drittländer</h2>
            <p className="text-muted-foreground">
              Die MOJO GmbH hat ihren Sitz in Deutschland. Deine Daten werden primär in 
              Deutschland (Hetzner Rechenzentrum) verarbeitet und gespeichert.
            </p>
            <p className="text-muted-foreground mt-4">
              Bei der Nutzung von Drittanbietern wie Clerk (Authentifizierung) können Daten 
              in die USA übermittelt werden. Dies erfolgt auf Grundlage von:
            </p>
            <ul className="list-disc list-inside text-muted-foreground mt-2 space-y-1">
              <li>EU-US Data Privacy Framework (soweit anwendbar)</li>
              <li>Standardvertragsklauseln (Standard Contractual Clauses, SCCs) der EU-Kommission</li>
            </ul>
            <p className="text-muted-foreground mt-4">
              Wir haben geeignete Schutzmaßnahmen implementiert, um ein angemessenes 
              Datenschutzniveau zu gewährleisten.
            </p>
          </section>

          {/* ═══════════════════════════════════════════════════════════════
              COOKIES & LOCALSTORAGE
              ═══════════════════════════════════════════════════════════════ */}
          <section className="prose prose-slate max-w-none">
            <h2 className="text-2xl font-bold mb-4 text-foreground">6. Cookies & lokale Speicherung</h2>
            
            <h3 className="text-lg font-semibold mt-6 mb-2 text-foreground">Cookie-Banner</h3>
            <p className="text-muted-foreground">
              Beim ersten Besuch zeigen wir ein Cookie-Banner an, über das du deine Einwilligung 
              erteilen kannst. Diese Einwilligung wird in deinem Browser gespeichert.
            </p>

            <h3 className="text-lg font-semibold mt-6 mb-2 text-foreground">Was wir speichern</h3>
            <ul className="list-disc list-inside text-muted-foreground space-y-1">
              <li><strong>Session-Cookies:</strong> Für Authentifizierung (Clerk)</li>
              <li><strong>Präferenzen:</strong> UI-Einstellungen (Sidebar, Theme)</li>
              <li><strong>Cookie-Consent:</strong> Deine Datenschutz-Entscheidung</li>
              <li><strong>Onboarding-Status:</strong> Fortschritt im Einrichtungsprozess</li>
            </ul>

            <div className="mt-6 p-4 bg-primary/10 border border-primary/20 rounded-xl">
              <p className="text-primary text-sm font-medium flex items-center gap-2">
                <CheckIcon />
                <span>Wir verwenden <strong>keine</strong> Marketing- oder Tracking-Cookies.</span>
              </p>
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════════════════
              WAS WIR NICHT TUN
              ═══════════════════════════════════════════════════════════════ */}
          <section>
              <h2 className="text-2xl font-bold mb-6 text-foreground">
              7. Was wir <span className="text-destructive">NICHT</span> tun
            </h2>
            <div className="grid md:grid-cols-2 gap-3">
              <NoDoCard text="Keine Marketing-Tracker (Google Analytics, Facebook Pixel)" />
              <NoDoCard text="Kein Verkauf deiner Daten an Dritte" />
              <NoDoCard text="Keine Profilerstellung für Werbezwecke" />
              <NoDoCard text="Keine unnötige Datensammlung" />
              <NoDoCard text="Keine Dark Patterns im Cookie-Banner" />
              <NoDoCard text="Keine Speicherung von Zahlungsdaten (Stripe übernimmt)" />
            </div>
          </section>

          {/* ═══════════════════════════════════════════════════════════════
              BESCHWERDERECHT
              ═══════════════════════════════════════════════════════════════ */}
          <section className="prose prose-slate max-w-none">
            <h2 className="text-2xl font-bold mb-4 text-foreground">8. Beschwerderecht</h2>
            <p className="text-muted-foreground">
              Du hast das Recht, dich bei einer Datenschutz-Aufsichtsbehörde zu beschweren, 
              wenn du der Ansicht bist, dass die Verarbeitung deiner Daten gegen die DSGVO verstößt.
            </p>
            <p className="text-muted-foreground mt-4">
              Für Beschwerden in Deutschland ist die zuständige Aufsichtsbehörde in der Regel 
              der Landesbeauftragte für Datenschutz deines Bundeslandes.
            </p>
          </section>

          {/* ═══════════════════════════════════════════════════════════════
              KONTAKT
              ═══════════════════════════════════════════════════════════════ */}
          <section className="bg-card rounded-2xl p-8 text-center">
            <h2 className="text-2xl font-bold mb-4 text-foreground">Fragen zum Datenschutz?</h2>
            <p className="text-muted-foreground mb-6 max-w-xl mx-auto">
              Unser Datenschutz-Team hilft dir gerne weiter. Wir antworten in der Regel innerhalb von 24 Stunden.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <a
                href="mailto:datenschutz@mojo-institut.de"
                className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-white font-semibold rounded-xl hover:bg-primary/90 transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
                datenschutz@mojo-institut.de
              </a>
              <a
                href={AUTH_MOJO_DATA_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-6 py-3 bg-card border border-border text-foreground font-semibold rounded-xl hover:bg-muted transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4" />
                </svg>
                Daten verwalten →
              </a>
            </div>
          </section>

          {/* Stand */}
          <p className="text-center text-sm text-muted-foreground">
            <strong>Stand:</strong> Januar 2026 • © MOJO GmbH, Schloßstrasse 2, 53773 Hennef
          </p>
        </div>
      </main>

      {/* Footer */}
      <footer className="py-8 px-4 border-t border-border">
        <div className="container mx-auto max-w-4xl flex flex-wrap justify-center gap-6 text-sm text-muted-foreground">
          <Link href="/landing" className="hover:text-primary">Startseite</Link>
          <Link href="/impressum" className="hover:text-primary">Impressum</Link>
          <Link href="/agb" className="hover:text-primary">AGB</Link>
        </div>
      </footer>
    </div>
  );
}

// Component: Rechte-Karte
function RightCard({ 
  icon, 
  title, 
  description, 
  action,
  variant = 'default'
}: { 
  icon: React.ReactNode;
  title: string;
  description: string;
  action: { label: string; href: string; external?: boolean };
  variant?: 'default' | 'danger';
}) {
  const bgClass = variant === 'danger' ? 'bg-destructive/10 border-destructive/20' : 'bg-card border-border';
  const iconClass = variant === 'danger' ? 'text-destructive' : 'text-primary';
  
  return (
    <div className={`p-5 rounded-xl border ${bgClass}`}>
      <div className={`w-10 h-10 rounded-lg bg-muted flex items-center justify-center mb-3 ${iconClass}`}>
        {icon}
      </div>
      <h3 className="font-semibold text-foreground mb-1">{title}</h3>
      <p className="text-sm text-muted-foreground mb-3">{description}</p>
      <a
        href={action.href}
        target={action.external ? '_blank' : undefined}
        rel={action.external ? 'noopener noreferrer' : undefined}
        className={`inline-flex items-center gap-1 text-sm font-medium ${variant === 'danger' ? 'text-destructive' : 'text-primary'} hover:underline`}
      >
        {action.label}
        {action.external && (
          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
          </svg>
        )}
      </a>
    </div>
  );
}

// Component: Sicherheits-Feature
function SecurityFeature({ 
  title, 
  description, 
  checks 
}: { 
  title: string;
  description: string;
  checks: string[];
}) {
  return (
    <div className="p-5 bg-card rounded-xl border border-border">
      <h3 className="font-semibold text-foreground mb-1">{title}</h3>
      <p className="text-sm text-muted-foreground mb-3">{description}</p>
      <div className="flex flex-wrap gap-3">
        {checks.map((check, idx) => (
          <div key={idx} className="flex items-center gap-2 text-sm">
            <CheckIcon />
            <span className="text-foreground">{check}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// Component: Was wir nicht tun
function NoDoCard({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-3 p-3 bg-destructive/10 rounded-lg border border-destructive/20">
      <div className="w-5 h-5 rounded-full bg-destructive/20 flex items-center justify-center flex-shrink-0">
        <svg className="w-3 h-3 text-destructive" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </div>
      <span className="text-sm text-destructive">{text}</span>
    </div>
  );
}

// Component: Drittanbieter
function ThirdPartyCard({ 
  name, 
  purpose, 
  location, 
  privacy 
}: { 
  name: string;
  purpose: string;
  location: string;
  privacy: string;
}) {
  return (
    <div className="flex items-center justify-between p-4 bg-card rounded-xl border border-border">
      <div>
        <h3 className="font-semibold text-foreground">{name}</h3>
        <p className="text-sm text-muted-foreground">{purpose}</p>
      </div>
      <div className="text-right">
        <div className="text-sm font-medium text-foreground">{location}</div>
        <a 
          href={privacy} 
          target="_blank" 
          rel="noopener noreferrer" 
          className="text-xs text-primary hover:underline"
        >
          Datenschutz →
        </a>
      </div>
    </div>
  );
}
