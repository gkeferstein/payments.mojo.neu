/**
 * Impressum
 * 
 * Rechtliche Hinweise für payments.mojo
 * Betreiber: MOJO GmbH, Hennef
 */

import Link from 'next/link';
import { Metadata } from 'next';
import { LandingNavigation } from '@/components/landing/LandingNavigation';

export const metadata: Metadata = {
  title: 'Impressum – payments.mojo',
  description: 'Impressum und rechtliche Hinweise für payments.mojo',
};

export default function ImpressumPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Navigation */}
      <LandingNavigation />

      {/* Content */}
      <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-12 max-w-4xl">
        <h1 className="text-4xl font-bold mb-8">Impressum</h1>
        
        <div className="prose prose-invert max-w-none space-y-8">
          <section>
            <h2 className="text-2xl font-semibold mb-4">Angaben gemäß § 5 TMG</h2>
            <p className="text-muted-foreground">
              MOJO GmbH<br />
              Schloßstrasse 2<br />
              53773 Hennef<br />
              Deutschland
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Vertreten durch</h2>
            <p className="text-muted-foreground">
              Geschäftsführer: Georg Keferstein
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Kontakt</h2>
            <p className="text-muted-foreground">
              E-Mail: support@mojo-institut.de<br />
              Website: payments.mojo-institut.de
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Registereintrag</h2>
            <p className="text-muted-foreground">
              Eintragung im Handelsregister<br />
              Registergericht: Amtsgericht Siegburg<br />
              Registernummer: HRB [wird nachgetragen]
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Umsatzsteuer-ID</h2>
            <p className="text-muted-foreground">
              Umsatzsteuer-Identifikationsnummer gemäß § 27 a Umsatzsteuergesetz:<br />
              DE [wird nachgetragen]
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Über diese Plattform</h2>
            <p className="text-muted-foreground">
              payments.mojo ist eine Software-as-a-Service (SaaS) Plattform für Zahlungsmanagement, 
              Rechnungsstellung und automatische Steuerrücklagenberechnung. Die Plattform wird von 
              der MOJO GmbH betrieben und ermöglicht es Selbstständigen und Unternehmen (Tenants), 
              ihre Zahlungen zu verwalten, Rechnungen zu erstellen und den Überblick über ihre 
              Finanzen zu behalten.
            </p>
            <p className="text-muted-foreground mt-4">
              <strong>Wichtiger Hinweis:</strong> Die MOJO GmbH ist Plattformbetreiber. 
              Die über die Plattform erstellten Rechnungen werden von den jeweiligen Tenants 
              (Unternehmen/Selbstständige) an ihre Kunden ausgestellt. Die MOJO GmbH ist nicht 
              Vertragspartner dieser Geschäftsbeziehungen.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Zahlungsabwicklung</h2>
            <p className="text-muted-foreground">
              Die Zahlungsabwicklung erfolgt über Stripe, Inc. (San Francisco, USA). 
              Die MOJO GmbH ist ein registrierter Plattformpartner von Stripe und nutzt 
              Stripe Connect für die Zahlungsabwicklung der Tenants.
            </p>
            <p className="text-muted-foreground mt-4">
              Stripe Payments Europe, Ltd. ist als Zahlungsinstitut in Irland zugelassen 
              und von der irischen Zentralbank reguliert.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Anwendbares Recht</h2>
            <p className="text-muted-foreground">
              Für die Nutzung der Plattform und alle daraus resultierenden Rechtsstreitigkeiten 
              gilt deutsches Recht unter Ausschluss des UN-Kaufrechts.
            </p>
            <p className="text-muted-foreground mt-4">
              Gerichtsstand für alle Streitigkeiten aus dem Vertragsverhältnis ist Siegburg, 
              soweit der Kunde Kaufmann, juristische Person des öffentlichen Rechts oder 
              öffentlich-rechtliches Sondervermögen ist.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">EU-Streitschlichtung</h2>
            <p className="text-muted-foreground">
              Die Europäische Kommission stellt eine Plattform zur Online-Streitbeilegung (OS) bereit:{' '}
              <a 
                href="https://ec.europa.eu/consumers/odr/" 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-primary hover:underline"
              >
                https://ec.europa.eu/consumers/odr/
              </a>
            </p>
            <p className="text-muted-foreground mt-4">
              Wir sind weder verpflichtet noch bereit, an einem Streitbeilegungsverfahren 
              vor einer Verbraucherschlichtungsstelle teilzunehmen.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Haftung für Inhalte</h2>
            <p className="text-muted-foreground">
              Als Diensteanbieter sind wir gemäß § 7 Abs.1 TMG für eigene Inhalte auf diesen 
              Seiten nach den allgemeinen Gesetzen verantwortlich. Nach §§ 8 bis 10 TMG sind wir 
              als Diensteanbieter jedoch nicht verpflichtet, übermittelte oder gespeicherte fremde 
              Informationen zu überwachen oder nach Umständen zu forschen, die auf eine rechtswidrige 
              Tätigkeit hinweisen.
            </p>
            <p className="text-muted-foreground mt-4">
              Verpflichtungen zur Entfernung oder Sperrung der Nutzung von Informationen nach den 
              allgemeinen Gesetzen bleiben hiervon unberührt. Eine diesbezügliche Haftung ist jedoch 
              erst ab dem Zeitpunkt der Kenntnis einer konkreten Rechtsverletzung möglich.
            </p>
            <p className="text-muted-foreground mt-4">
              Für die Inhalte, die Tenants über die Plattform erstellen und veröffentlichen 
              (z.B. Rechnungen, Produkte), sind die jeweiligen Tenants selbst verantwortlich.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Haftung für Links</h2>
            <p className="text-muted-foreground">
              Unser Angebot enthält Links zu externen Websites Dritter, auf deren Inhalte wir 
              keinen Einfluss haben. Deshalb können wir für diese fremden Inhalte auch keine 
              Gewähr übernehmen. Für die Inhalte der verlinkten Seiten ist stets der jeweilige 
              Anbieter oder Betreiber der Seiten verantwortlich.
            </p>
            <p className="text-muted-foreground mt-4">
              Die verlinkten Seiten wurden zum Zeitpunkt der Verlinkung auf mögliche Rechtsverstöße 
              überprüft. Rechtswidrige Inhalte waren zum Zeitpunkt der Verlinkung nicht erkennbar. 
              Eine permanente inhaltliche Kontrolle der verlinkten Seiten ist jedoch ohne konkrete 
              Anhaltspunkte einer Rechtsverletzung nicht zumutbar.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">Urheberrecht</h2>
            <p className="text-muted-foreground">
              Die durch die Seitenbetreiber erstellten Inhalte und Werke auf diesen Seiten 
              unterliegen dem deutschen Urheberrecht. Die Vervielfältigung, Bearbeitung, 
              Verbreitung und jede Art der Verwertung außerhalb der Grenzen des Urheberrechtes 
              bedürfen der schriftlichen Zustimmung des jeweiligen Autors bzw. Erstellers.
            </p>
            <p className="text-muted-foreground mt-4">
              Downloads und Kopien dieser Seite sind nur für den privaten, nicht kommerziellen 
              Gebrauch gestattet.
            </p>
          </section>

          <section>
            <p className="text-muted-foreground text-sm">
              Stand: Januar 2026
            </p>
          </section>
        </div>

        <div className="mt-12 pt-8 border-t border-border/40">
          <Link href="/landing" className="text-primary hover:underline">
            ← Zurück zur Startseite
          </Link>
        </div>
      </main>
    </div>
  );
}
