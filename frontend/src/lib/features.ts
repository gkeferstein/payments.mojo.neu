/**
 * Feature Flags - Lean Launch Strategy
 *
 * CORE: Features die beim Launch aktiv sind
 * FLAGGED: Features die stufenweise aktiviert werden
 *
 * Strategie: Extrem schlanker Start mit Fokus auf Handyzahlung.
 * Alle anderen Features sind gebaut, aber hidden bis wir sie brauchen.
 */

export const features = {
  // ═══════════════════════════════════════════
  // CORE - Launch Features (immer aktiv)
  // ═══════════════════════════════════════════

  /** Haupt-Dashboard mit Übersicht */
  dashboard: true,

  /** Zahlungen annehmen & verwalten (Handyzahlung = Killer Feature) */
  payments: true,

  /** Automatische Rechnungserstellung */
  invoices: true,

  /** Monatliche Abrechnungen + DATEV-Export */
  statements: true,

  /** Kundenverwaltung */
  customers: true,

  /** Produkte/Services anlegen */
  products: true,

  /** Onboarding Flow (Stripe Connect) */
  onboarding: true,

  /** Waitlist (Pre-Launch) */
  waitlist: true,

  // ═══════════════════════════════════════════
  // PHASE 2 - Nach Product-Market-Fit aktivieren
  // ═══════════════════════════════════════════

  /** Buchungen/Orders als separate Ansicht */
  orders: true,

  /** Einnahmen-Statistiken */
  stats: true,

  // ═══════════════════════════════════════════
  // PHASE 3 - Feature-Flagged (hidden)
  // ═══════════════════════════════════════════

  /** WooCommerce & Shop-Integrationen */
  channels: false,

  /** Mehrere Zahlungsanbieter (BTCPay etc.) */
  paymentProviders: false,

  /** API Keys für Drittanbieter */
  apiKeys: false,

  /** Steuerplaner / Tax Calculator */
  taxPlanner: false,

  /** Team-Verwaltung */
  team: false,

  /** Hilfe-Center (detailliert) */
  helpCenter: false,

  /** AI Chat Demo auf Landing Page */
  aiChatDemo: false,

  /** Roadmap-Seite */
  roadmap: false,

  /** Changelog-Seite */
  changelog: false,

  /** API-Dokumentation */
  apiDocs: false,

  /** Steuerberater-Partnerprogramm */
  partnerProgram: false,

  /** Invoice Templates Customization */
  invoiceTemplates: false,
} as const;

export type FeatureKey = keyof typeof features;

/**
 * Prüft ob ein Feature aktiv ist.
 * Kann später durch Remote Config / DB ersetzt werden.
 */
export function isFeatureEnabled(feature: FeatureKey): boolean {
  return features[feature] ?? false;
}
