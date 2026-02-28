'use client';

const faqs = [
  {
    question: 'Was passiert, wenn mein Kunde gerade nicht per Karte zahlen kann?',
    answer: 'Kein Problem, es wird eine Bestellung ausgelöst und dein Kunde erhält die Zahlungsaufforderung sofort per E-Mail und kann die Zahlung zu Hause nachholen.'
  },
  {
    question: 'Wie lange dauert die Einrichtung?',
    answer: 'In nur 3 Minuten bist du startklar. Du erstellst einen Account, verbindest dein Stripe-Konto und kannst sofort loslegen.'
  },
  {
    question: 'Was kostet payments.mojo?',
    answer: 'Einfach 3,9% + 0,50€ pro Transaktion. Keine Grundgebühr, keine versteckten Kosten, keine Mindestumsätze, jederzeit kündbar.'
  },
  {
    question: 'Ist payments.mojo DSGVO-konform?',
    answer: 'Ja, absolut. Alle Daten werden in Deutschland gespeichert und verarbeitet. Wir sind DSGVO- und GoBD-konform.'
  },
  {
    question: 'Kann ich meine bestehenden Tools weiter nutzen?',
    answer: 'Ja, payments.mojo lässt sich mit WooCommerce, Shopify und anderen Systemen verbinden. Du kannst es parallel nutzen oder komplett umstellen.'
  },
  {
    question: 'Gibt es eine Grundgebühr oder Vertragsbindung?',
    answer: 'Nein. Du zahlst nur 3,9% + 0,50€ pro Transaktion – keine monatliche Grundgebühr, keine Mindestlaufzeit, keine versteckten Kosten. Du kannst jederzeit aufhören. Es fallen nur Gebühren an, wenn du tatsächlich Zahlungen entgegennimmst.'
  },
  {
    question: 'Wie sicher ist die KI-gestützte Hilfe?',
    answer: 'Deine Sicherheit steht für uns an erster Stelle. Unsere KI-Hilfe nutzt modernste Technologie von OpenAI, ist aber mit umfassenden Sicherheitsmaßnahmen geschützt: Alle persönlichen Daten (E-Mails, Telefonnummern, Kreditkarten) werden automatisch herausgefiltert, bevor sie an die KI gesendet werden. Die KI sieht nur aggregierte Statistiken (z.B. "1.234€ Umsatz im April"), niemals persönliche Kundendaten. Alle Anfragen werden für 30 Tage protokolliert und dann automatisch gelöscht. Deine Daten werden nicht für Training verwendet. Wir nutzen die KI, um dir bessere Antworten zu geben – aber deine Privatsphäre bleibt geschützt.'
  }
];

export function FAQSection() {
  return (
    <section 
      className="relative z-10 py-20 px-4 sm:px-6 lg:px-8 bg-slate-50"
      aria-labelledby="faq-heading"
    >
      <div className="container mx-auto max-w-3xl">
        <div className="text-center mb-12">
          <h2 id="faq-heading" className="text-3xl sm:text-4xl font-bold mb-4 text-foreground">
            Häufige <span className="text-primary">Fragen</span>
          </h2>
          <p className="text-lg text-muted-foreground">
            Alles, was du wissen musst
          </p>
        </div>

        <div className="space-y-4" role="list" aria-label="Häufig gestellte Fragen">
          {faqs.map((faq, idx) => (
            <details 
              key={idx} 
              className="group bg-white rounded-2xl border border-border p-6 hover:border-primary/30 transition-all"
              role="listitem"
            >
              <summary className="flex items-center justify-between cursor-pointer list-none focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 rounded-lg p-2 -m-2">
                <span className="text-lg font-semibold text-foreground pr-4">{faq.question}</span>
                <div className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center group-open:bg-primary group-open:text-white transition-colors" aria-hidden="true">
                  <svg className="w-4 h-4 transform group-open:rotate-180 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </summary>
              <div className="mt-4 pt-4 border-t border-border">
                <p className="text-muted-foreground leading-relaxed">{faq.answer}</p>
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
