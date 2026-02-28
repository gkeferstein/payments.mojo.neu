/**
 * Allgemeine Geschäftsbedingungen (AGB)
 * 
 * Terms of Service for payments.mojo platform
 * Betreiber: MOJO GmbH, Hennef
 */

import Link from 'next/link';
import { Metadata } from 'next';
import { LandingNavigation } from '@/components/landing/LandingNavigation';

export const metadata: Metadata = {
  title: 'AGB – payments.mojo',
  description: 'Allgemeine Geschäftsbedingungen für payments.mojo',
};

export default function AGBPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Navigation */}
      <LandingNavigation />

      {/* Content */}
      <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-12 max-w-4xl">
        <h1 className="text-4xl font-bold mb-8">Allgemeine Geschäftsbedingungen</h1>
        
        <div className="prose prose-invert max-w-none space-y-8">
          <section>
            <h2 className="text-2xl font-semibold mb-4">§ 1 Geltungsbereich und Vertragsparteien</h2>
            <p className="text-muted-foreground">
              (1) Diese Allgemeinen Geschäftsbedingungen (AGB) gelten für alle Verträge zwischen 
              der MOJO GmbH, Schloßstrasse 2, 53773 Hennef (nachfolgend &quot;Plattformbetreiber&quot; 
              oder &quot;wir&quot;) und dem Kunden (nachfolgend &quot;Tenant&quot; oder &quot;Sie&quot;) 
              über die Nutzung der Plattform &quot;payments.mojo&quot;.
            </p>
            <p className="text-muted-foreground mt-4">
              (2) Abweichende Bedingungen des Tenants werden nicht anerkannt, es sei denn, 
              wir stimmen ihrer Geltung ausdrücklich schriftlich zu.
            </p>
            <p className="text-muted-foreground mt-4">
              (3) Die Plattform richtet sich ausschließlich an Unternehmer im Sinne von § 14 BGB, 
              nicht an Verbraucher.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">§ 2 Vertragsgegenstand</h2>
            <p className="text-muted-foreground">
              (1) Der Plattformbetreiber stellt dem Tenant die Software &quot;payments.mojo&quot; als 
              Software-as-a-Service (SaaS) zur Nutzung über das Internet bereit.
            </p>
            <p className="text-muted-foreground mt-4">
              (2) Die Plattform ermöglicht:
            </p>
            <ul className="list-disc list-inside text-muted-foreground mt-2 space-y-1">
              <li>Die Verwaltung von Bestellungen und Zahlungen</li>
              <li>Die Erstellung und Verwaltung von Rechnungen (GoBD-konform)</li>
              <li>Die automatische Berechnung von Steuerrücklagen</li>
              <li>Die Anbindung von Verkaufskanälen (z.B. WooCommerce, Shopify)</li>
              <li>Die Integration mit Zahlungsdienstleistern (Stripe Connect)</li>
              <li>Finanzübersichten und Auswertungen</li>
              <li>Export-Funktionen für Steuerberater</li>
            </ul>
            <p className="text-muted-foreground mt-4">
              (3) <strong>Wichtige Klarstellung:</strong> Die Rechnungen, die über die Plattform 
              erstellt werden, werden vom Tenant an seine Kunden ausgestellt. Der Plattformbetreiber 
              ist nicht Vertragspartner dieser Geschäftsbeziehungen. Der Tenant ist für die 
              Richtigkeit und Vollständigkeit seiner Rechnungen selbst verantwortlich.
            </p>
            <p className="text-muted-foreground mt-4">
              (4) <strong>Keine Steuerberatung:</strong> Die automatische Steuerrücklagenberechnung 
              dient ausschließlich der Orientierung und ersetzt keine professionelle Steuerberatung. 
              Der Tenant ist für seine steuerlichen Pflichten selbst verantwortlich.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">§ 3 Vertragsschluss und Registrierung</h2>
            <p className="text-muted-foreground">
              (1) Der Vertrag kommt durch die Registrierung des Tenants und die Aktivierung 
              des Kontos durch den Plattformbetreiber zustande.
            </p>
            <p className="text-muted-foreground mt-4">
              (2) Der Tenant ist verpflichtet, bei der Registrierung wahrheitsgemäße und 
              vollständige Angaben zu machen, insbesondere:
            </p>
            <ul className="list-disc list-inside text-muted-foreground mt-2 space-y-1">
              <li>Vollständiger Firmenname und Rechtsform</li>
              <li>Geschäftsadresse</li>
              <li>Umsatzsteuer-Identifikationsnummer (falls vorhanden)</li>
              <li>Steuernummer</li>
              <li>Kontaktdaten</li>
              <li>Bankverbindung für Auszahlungen</li>
            </ul>
            <p className="text-muted-foreground mt-4">
              (3) Der Tenant ist verpflichtet, seine Firmendaten in den Plattform-Einstellungen 
              vollständig zu hinterlegen, damit korrekte Rechnungen erstellt werden können.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">§ 4 Preise und Zahlung</h2>
            <p className="text-muted-foreground">
              (1) Die aktuellen Preise sind auf der Website des Plattformbetreibers einsehbar.
            </p>
            <p className="text-muted-foreground mt-4">
              (2) Die Plattformgebühr (Platform Fee) beträgt standardmäßig 3,9% pro Transaktion 
              zuzüglich 0,50 EUR pro Transaktion. Die Stripe-Gebühren sind bereits in dieser 
              all-inclusive Gebühr enthalten.
            </p>
            <p className="text-muted-foreground mt-4">
              (3) Beispielberechnung: Bei einer Transaktion über 100 EUR beträgt die 
              Platform Fee (100 EUR × 3,9%) + 0,50 EUR = 3,90 EUR + 0,50 EUR = 4,40 EUR.
            </p>
            <p className="text-muted-foreground mt-4">
              (4) Die Platform Fee wird automatisch bei jeder Transaktion einbehalten und 
              direkt an den Plattformbetreiber weitergeleitet.
            </p>
            <p className="text-muted-foreground mt-4">
              (5) Alle Preise verstehen sich als Nettopreise zuzüglich der gesetzlichen 
              Mehrwertsteuer in der jeweils gültigen Höhe.
            </p>
            <p className="text-muted-foreground mt-4">
              (6) Es fallen keine monatlichen Grundgebühren an. Die Nutzung der Plattform 
              ist kostenfrei – Gebühren entstehen nur bei tatsächlichen Transaktionen.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">§ 5 Stripe Connect</h2>
            <p className="text-muted-foreground">
              (1) Die Zahlungsabwicklung erfolgt über Stripe Connect. Der Tenant muss ein 
              Stripe-Konto erstellen und das Onboarding abschließen, um Zahlungen empfangen 
              zu können.
            </p>
            <p className="text-muted-foreground mt-4">
              (2) Der Tenant schließt mit Stripe einen separaten Vertrag über die 
              Zahlungsabwicklung (Stripe Connected Account Agreement). Der Plattformbetreiber 
              ist nicht Vertragspartner dieses Verhältnisses.
            </p>
            <p className="text-muted-foreground mt-4">
              (3) Auszahlungen an den Tenant erfolgen gemäß den Stripe-Richtlinien direkt 
              auf das vom Tenant hinterlegte Bankkonto.
            </p>
            <p className="text-muted-foreground mt-4">
              (4) Der Tenant ist verpflichtet, die Stripe Terms of Service einzuhalten und 
              sein Stripe-Konto aktuell zu halten.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">§ 6 Pflichten des Tenants</h2>
            <p className="text-muted-foreground">
              (1) Der Tenant ist verpflichtet:
            </p>
            <ul className="list-disc list-inside text-muted-foreground mt-2 space-y-1">
              <li>Seine Zugangsdaten geheim zu halten und vor dem Zugriff Dritter zu schützen</li>
              <li>Seine Firmendaten aktuell und vollständig zu halten</li>
              <li>Die Plattform nur im Rahmen der geltenden Gesetze zu nutzen</li>
              <li>Für die Richtigkeit seiner Rechnungen selbst zu sorgen</li>
              <li>Seinen steuerlichen Pflichten selbständig nachzukommen</li>
              <li>Die GoBD-Anforderungen bei der Rechnungsstellung zu beachten</li>
              <li>Rechnungen unverzüglich nach Leistungserbringung zu erstellen</li>
            </ul>
            <p className="text-muted-foreground mt-4">
              (2) Der Tenant ist allein verantwortlich für die korrekte steuerliche Behandlung 
              seiner Geschäfte, insbesondere für die korrekte Ausweisung der Umsatzsteuer auf 
              seinen Rechnungen.
            </p>
            <p className="text-muted-foreground mt-4">
              (3) Der Tenant verpflichtet sich, die Plattform nicht für illegale Zwecke, 
              Betrug oder Geldwäsche zu nutzen.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">§ 7 Verfügbarkeit und Support</h2>
            <p className="text-muted-foreground">
              (1) Der Plattformbetreiber bemüht sich um eine Verfügbarkeit der Plattform von 
              99,5% im Jahresmittel.
            </p>
            <p className="text-muted-foreground mt-4">
              (2) Hiervon ausgenommen sind Zeiten für Wartungsarbeiten, die nach Möglichkeit 
              vorab angekündigt werden.
            </p>
            <p className="text-muted-foreground mt-4">
              (3) Support-Anfragen können per E-Mail an support@mojo-institut.de gerichtet werden.
              Wir bemühen uns um eine Antwort innerhalb von 24 Stunden an Werktagen.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">§ 8 Datensicherung und Aufbewahrung</h2>
            <p className="text-muted-foreground">
              (1) Der Plattformbetreiber führt regelmäßige Datensicherungen durch.
            </p>
            <p className="text-muted-foreground mt-4">
              (2) Rechnungsdaten werden gemäß den gesetzlichen Aufbewahrungsfristen (§ 14b UStG) 
              für mindestens 10 Jahre aufbewahrt.
            </p>
            <p className="text-muted-foreground mt-4">
              (3) Der Tenant ist zusätzlich für die Sicherung seiner eigenen Daten verantwortlich 
              und sollte regelmäßig Exporte erstellen.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">§ 9 Datenschutz</h2>
            <p className="text-muted-foreground">
              (1) Der Plattformbetreiber verarbeitet personenbezogene Daten gemäß der 
              Datenschutz-Grundverordnung (DSGVO) und dem Bundesdatenschutzgesetz (BDSG).
            </p>
            <p className="text-muted-foreground mt-4">
              (2) Details zur Datenverarbeitung finden Sie in unserer{' '}
              <Link href="/datenschutz" className="text-primary hover:underline">Datenschutzerklärung</Link>.
            </p>
            <p className="text-muted-foreground mt-4">
              (3) Die Server befinden sich in Deutschland (Hetzner Rechenzentrum).
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">§ 10 Kündigung</h2>
            <p className="text-muted-foreground">
              (1) Der Vertrag kann von beiden Seiten jederzeit zum Ende des laufenden Monats 
              gekündigt werden.
            </p>
            <p className="text-muted-foreground mt-4">
              (2) Die Kündigung kann über die Kontoeinstellungen oder per E-Mail erfolgen.
            </p>
            <p className="text-muted-foreground mt-4">
              (3) Nach Kündigung hat der Tenant 30 Tage Zeit, seine Daten zu exportieren. 
              Rechnungsdaten werden gemäß der gesetzlichen Aufbewahrungspflicht weiterhin 
              gespeichert.
            </p>
            <p className="text-muted-foreground mt-4">
              (4) Das Recht zur außerordentlichen Kündigung aus wichtigem Grund bleibt unberührt.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">§ 11 Haftung</h2>
            <p className="text-muted-foreground">
              (1) Der Plattformbetreiber haftet unbeschränkt für Vorsatz und grobe Fahrlässigkeit 
              sowie für Schäden aus der Verletzung des Lebens, des Körpers oder der Gesundheit.
            </p>
            <p className="text-muted-foreground mt-4">
              (2) Für leichte Fahrlässigkeit haftet der Plattformbetreiber nur bei Verletzung 
              wesentlicher Vertragspflichten (Kardinalpflichten) und der Höhe nach begrenzt auf 
              den vorhersehbaren, typischerweise eintretenden Schaden.
            </p>
            <p className="text-muted-foreground mt-4">
              (3) Die Haftung für Datenverlust wird auf den typischen Wiederherstellungsaufwand 
              beschränkt, der bei regelmäßiger Datensicherung entstanden wäre.
            </p>
            <p className="text-muted-foreground mt-4">
              (4) Der Plattformbetreiber haftet nicht für:
            </p>
            <ul className="list-disc list-inside text-muted-foreground mt-2 space-y-1">
              <li>Die Richtigkeit der vom Tenant erstellten Rechnungen</li>
              <li>Die Erfüllung der steuerlichen Pflichten des Tenants</li>
              <li>Fehler in der automatischen Steuerrücklagenberechnung</li>
              <li>Schäden durch Störungen bei Drittanbietern (Stripe, Hetzner)</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">§ 12 Änderungen der AGB</h2>
            <p className="text-muted-foreground">
              (1) Der Plattformbetreiber behält sich vor, diese AGB zu ändern.
            </p>
            <p className="text-muted-foreground mt-4">
              (2) Änderungen werden dem Tenant mindestens 4 Wochen vor Inkrafttreten 
              per E-Mail mitgeteilt.
            </p>
            <p className="text-muted-foreground mt-4">
              (3) Widerspricht der Tenant nicht innerhalb von 4 Wochen nach Zugang der 
              Mitteilung, gelten die Änderungen als genehmigt. Auf diese Folge wird in 
              der Änderungsmitteilung besonders hingewiesen.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4">§ 13 Schlussbestimmungen</h2>
            <p className="text-muted-foreground">
              (1) Es gilt das Recht der Bundesrepublik Deutschland unter Ausschluss des 
              UN-Kaufrechts.
            </p>
            <p className="text-muted-foreground mt-4">
              (2) Gerichtsstand für alle Streitigkeiten aus dem Vertragsverhältnis ist Siegburg, 
              soweit der Tenant Kaufmann, juristische Person des öffentlichen Rechts oder 
              öffentlich-rechtliches Sondervermögen ist.
            </p>
            <p className="text-muted-foreground mt-4">
              (3) Sollten einzelne Bestimmungen dieser AGB unwirksam sein oder werden, bleibt 
              die Wirksamkeit der übrigen Bestimmungen unberührt. Anstelle der unwirksamen 
              Bestimmung gilt eine wirksame Regelung, die dem wirtschaftlichen Zweck der 
              unwirksamen Bestimmung am nächsten kommt.
            </p>
            <p className="text-muted-foreground mt-4">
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
