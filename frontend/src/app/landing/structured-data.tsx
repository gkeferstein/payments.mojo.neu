/**
 * Structured Data (JSON-LD) for SEO
 * FAQ Schema, Organization Schema, etc.
 */

export const faqSchema = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    {
      '@type': 'Question',
      name: 'Was passiert, wenn mein Kunde gerade nicht per Karte zahlen kann?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Kein Problem, es wird eine Bestellung ausgelöst und dein Kunde erhält die Zahlungsaufforderung sofort per E-Mail und kann die Zahlung zu Hause nachholen.'
      }
    },
    {
      '@type': 'Question',
      name: 'Wie lange dauert die Einrichtung?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'In nur 3 Minuten bist du startklar. Du erstellst einen Account, verbindest dein Stripe-Konto und kannst sofort loslegen.'
      }
    },
    {
      '@type': 'Question',
      name: 'Was kostet payments.mojo?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Einfach 3,9% + 0,50€ pro Transaktion. Keine Grundgebühr, keine versteckten Kosten, keine Mindestumsätze, jederzeit kündbar.'
      }
    },
    {
      '@type': 'Question',
      name: 'Ist payments.mojo DSGVO-konform?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Ja, absolut. Alle Daten werden in Deutschland gespeichert und verarbeitet. Wir sind DSGVO- und GoBD-konform.'
      }
    },
    {
      '@type': 'Question',
      name: 'Kann ich meine bestehenden Tools weiter nutzen?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Ja, payments.mojo lässt sich mit WooCommerce, Shopify und anderen Systemen verbinden. Du kannst es parallel nutzen oder komplett umstellen.'
      }
    },
    {
      '@type': 'Question',
      name: 'Was passiert nach der 30-tägigen Testphase?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Nach 30 Tagen kannst du entscheiden, ob du weitermachen möchtest. Keine automatische Verlängerung, keine Kreditkarte nötig. Du zahlst nur, wenn du zufrieden bist.'
      }
    },
  ]
};

// Helper function to get site URL safely
function getSiteUrl(): string {
  if (typeof window !== 'undefined') {
    return window.location.origin;
  }
  if (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_SITE_URL) {
    return process.env.NEXT_PUBLIC_SITE_URL;
  }
  return 'https://payments.mojo-institut.de';
}

export const organizationSchema = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'MOJO Institut',
  url: getSiteUrl(),
  logo: `${getSiteUrl()}/logo.png`,
  contactPoint: {
    '@type': 'ContactPoint',
    email: 'support@mojo-institut.de',
    contactType: 'customer service',
    areaServed: 'DE',
    availableLanguage: 'German'
  },
  sameAs: [
    // Add social media links when available
  ]
};

export const softwareApplicationSchema = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'payments.mojo',
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Web',
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'EUR',
    priceSpecification: {
      '@type': 'UnitPriceSpecification',
      price: '0',
      priceCurrency: 'EUR',
      valueAddedTaxIncluded: true
    }
  },
  aggregateRating: {
    '@type': 'AggregateRating',
    ratingValue: '5',
    ratingCount: '3'
  }
};
