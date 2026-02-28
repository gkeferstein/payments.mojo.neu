/**
 * Help Content Data
 * Zentrale Datenstruktur für alle Hilfe-Inhalte
 */

import { 
  Rocket, ShoppingCart, CreditCard, FileText, Users, 
  Settings, AlertTriangle, Zap, Mail, Key, BarChart3,
  Receipt, Calculator, Wallet, Radio, HelpCircle
} from 'lucide-react';
import { ReactNode } from 'react';

export interface HelpArticle {
  id: string;
  title: string;
  description: string;
  categoryId: string;
  tags: string[];
  content?: string;
  relatedArticles?: string[];
  relatedFeatures?: { label: string; href: string }[];
  searchKeywords: string[];
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  estimatedTime: string;
  steps?: {
    title: string;
    description: string;
    action?: { label: string; href: string };
  }[];
}

export interface HelpCategory {
  id: string;
  title: string;
  description: string;
  icon: string; // Icon name as string for serialization
  color: string;
  bgColor: string;
  order: number;
}

export interface FAQItem {
  id: string;
  question: string;
  answer: string;
  categoryId: string;
  tags: string[];
}

export interface QuickAction {
  id: string;
  title: string;
  description: string;
  icon: string;
  href: string;
  color: string;
  bgColor: string;
}

// Categories
export const HELP_CATEGORIES: HelpCategory[] = [
  {
    id: 'getting-started',
    title: 'Erste Schritte',
    description: 'Starte durch mit payments.mojo',
    icon: 'Rocket',
    color: 'text-emerald-500',
    bgColor: 'bg-emerald-500/10',
    order: 1,
  },
  {
    id: 'payments',
    title: 'Zahlungen',
    description: 'Zahlungen empfangen & verwalten',
    icon: 'CreditCard',
    color: 'text-blue-500',
    bgColor: 'bg-blue-500/10',
    order: 2,
  },
  {
    id: 'invoices',
    title: 'Rechnungen',
    description: 'GoBD-konforme Rechnungen erstellen',
    icon: 'FileText',
    color: 'text-purple-500',
    bgColor: 'bg-purple-500/10',
    order: 3,
  },
  {
    id: 'integrations',
    title: 'Integrationen',
    description: 'Shop & Tools verbinden',
    icon: 'ShoppingCart',
    color: 'text-orange-500',
    bgColor: 'bg-orange-500/10',
    order: 4,
  },
  {
    id: 'team',
    title: 'Team',
    description: 'Teammitglieder verwalten',
    icon: 'Users',
    color: 'text-pink-500',
    bgColor: 'bg-pink-500/10',
    order: 5,
  },
  {
    id: 'troubleshooting',
    title: 'Problemlösung',
    description: 'Häufige Probleme beheben',
    icon: 'AlertTriangle',
    color: 'text-amber-500',
    bgColor: 'bg-amber-500/10',
    order: 6,
  },
];

// Quick Actions
export const QUICK_ACTIONS: QuickAction[] = [
  {
    id: 'connect-stripe',
    title: 'Stripe verbinden',
    description: 'Kartenzahlungen empfangen',
    icon: 'CreditCard',
    href: '/settings/payment-providers',
    color: 'text-[#635bff]',
    bgColor: 'bg-[#635bff]/10',
  },
  {
    id: 'connect-shop',
    title: 'Shop verbinden',
    description: 'WooCommerce anbinden',
    icon: 'ShoppingCart',
    href: '/settings/channels',
    color: 'text-purple-500',
    bgColor: 'bg-purple-500/10',
  },
  {
    id: 'invite-team',
    title: 'Team einladen',
    description: 'Zusammen arbeiten',
    icon: 'Users',
    href: '/team',
    color: 'text-blue-500',
    bgColor: 'bg-blue-500/10',
  },
  {
    id: 'create-invoice',
    title: 'Rechnung erstellen',
    description: 'GoBD-konform',
    icon: 'FileText',
    href: '/invoices',
    color: 'text-emerald-500',
    bgColor: 'bg-emerald-500/10',
  },
];

// Articles
export const HELP_ARTICLES: HelpArticle[] = [
  // Getting Started
  {
    id: 'gs-1',
    title: 'Organisation erstellen',
    description: 'Deine Organisation ist der zentrale Ort für dein Business. Hier verwaltest du alle Einstellungen, Teammitglieder und Zahlungen.',
    categoryId: 'getting-started',
    tags: ['start', 'organisation', 'setup'],
    searchKeywords: ['organisation', 'erstellen', 'anfangen', 'start', 'neu'],
    difficulty: 'beginner',
    estimatedTime: '2 Min',
    relatedFeatures: [{ label: 'Team verwalten', href: '/team' }],
    steps: [
      {
        title: 'Konto erstellen',
        description: 'Registriere dich mit deiner E-Mail-Adresse oder melde dich an.',
      },
      {
        title: 'Organisation benennen',
        description: 'Gib deiner Organisation einen Namen (z.B. "Meine Praxis" oder dein Firmenname).',
      },
      {
        title: 'Erste Einstellungen',
        description: 'Wähle deine Währung und Zeitzone aus.',
        action: { label: 'Einstellungen öffnen', href: '/settings/payment-providers' },
      },
    ],
  },
  {
    id: 'gs-2',
    title: 'Stripe verbinden',
    description: 'Verbinde dein Stripe-Konto, um Kartenzahlungen zu empfangen. Die Einrichtung dauert nur wenige Minuten.',
    categoryId: 'getting-started',
    tags: ['stripe', 'karten', 'zahlungen', 'setup'],
    searchKeywords: ['stripe', 'karte', 'kredit', 'verbinden', 'einrichten', 'zahlungen'],
    difficulty: 'beginner',
    estimatedTime: '5 Min',
    relatedFeatures: [{ label: 'Stripe einrichten', href: '/settings/payment-providers' }],
    steps: [
      {
        title: 'Stripe-Konto verbinden',
        description: 'Klicke auf "Stripe verbinden". Du wirst zu Stripe weitergeleitet.',
        action: { label: 'Stripe verbinden', href: '/settings/payment-providers' },
      },
      {
        title: 'Geschäftsdaten eingeben',
        description: 'Stripe fragt nach deinen Geschäftsdaten (Name, Adresse, Bankverbindung). Das dauert ca. 5-10 Minuten.',
      },
      {
        title: 'Verifizierung abwarten',
        description: 'Stripe überprüft deine Angaben. Bei den meisten Accounts geht das innerhalb von Minuten.',
      },
      {
        title: 'Loslegen!',
        description: 'Nach der Verknüpfung werden alle Zahlungen automatisch auf dein Bankkonto überwiesen.',
      },
    ],
  },
  {
    id: 'gs-3',
    title: 'WooCommerce verbinden',
    description: 'Verbinde deinen WooCommerce-Shop, um Buchungen automatisch zu synchronisieren.',
    categoryId: 'getting-started',
    tags: ['woocommerce', 'shop', 'integration', 'sync'],
    searchKeywords: ['woocommerce', 'shop', 'verbinden', 'synchronisieren', 'wordpress'],
    difficulty: 'intermediate',
    estimatedTime: '10 Min',
    relatedFeatures: [{ label: 'Zahlungswege', href: '/settings/channels' }],
    steps: [
      {
        title: 'API-Schlüssel in WooCommerce erstellen',
        description: 'Öffne in deinem WordPress-Admin: WooCommerce → Einstellungen → Erweitert → REST-API. Klicke auf "Schlüssel hinzufügen" und wähle "Lesen/Schreiben".',
      },
      {
        title: 'Schlüssel kopieren',
        description: 'Kopiere den "Consumer Key" (beginnt mit ck_) und das "Consumer Secret" (beginnt mit cs_). Das Secret wird nur einmal angezeigt!',
      },
      {
        title: 'Hier eintragen',
        description: 'Gehe zu Einstellungen → Zahlungswege → WooCommerce und trage deine Shop-URL und die Schlüssel ein.',
        action: { label: 'Jetzt verbinden', href: '/settings/channels' },
      },
      {
        title: 'Verbindung testen',
        description: 'Klicke auf "Testen" um sicherzustellen, dass die Verbindung funktioniert.',
      },
    ],
  },
  // Payments
  {
    id: 'pay-1',
    title: 'Zahlungen verstehen',
    description: 'So funktionieren Zahlungen in payments.mojo – von der Buchung bis zur Auszahlung.',
    categoryId: 'payments',
    tags: ['zahlungen', 'überblick', 'grundlagen'],
    searchKeywords: ['zahlung', 'verstehen', 'wie', 'funktioniert', 'ablauf'],
    difficulty: 'beginner',
    estimatedTime: '3 Min',
    relatedFeatures: [{ label: 'Zahlungen ansehen', href: '/payments' }],
  },
  {
    id: 'pay-2',
    title: 'Auszahlungen & Gebühren',
    description: 'Wann und wie du dein Geld erhältst – und welche Gebühren anfallen.',
    categoryId: 'payments',
    tags: ['auszahlung', 'gebühren', 'stripe', 'geld'],
    searchKeywords: ['auszahlung', 'gebühr', 'kosten', 'wann', 'geld', 'konto'],
    difficulty: 'beginner',
    estimatedTime: '4 Min',
    relatedFeatures: [{ label: 'Abrechnungen', href: '/statements' }],
  },
  {
    id: 'pay-3',
    title: 'Rückerstattungen durchführen',
    description: 'So erstattst du Zahlungen teilweise oder vollständig zurück.',
    categoryId: 'payments',
    tags: ['rückerstattung', 'refund', 'storno'],
    searchKeywords: ['rückerstattung', 'refund', 'storno', 'zurück', 'erstatten'],
    difficulty: 'intermediate',
    estimatedTime: '3 Min',
    relatedFeatures: [{ label: 'Zahlungen', href: '/payments' }],
  },
  // Invoices
  {
    id: 'inv-1',
    title: 'Rechnungen erstellen',
    description: 'Erstelle professionelle, GoBD-konforme Rechnungen in wenigen Klicks.',
    categoryId: 'invoices',
    tags: ['rechnung', 'erstellen', 'gobd'],
    searchKeywords: ['rechnung', 'erstellen', 'neu', 'anlegen', 'invoice'],
    difficulty: 'beginner',
    estimatedTime: '3 Min',
    relatedFeatures: [{ label: 'Rechnungen', href: '/invoices' }],
  },
  {
    id: 'inv-2',
    title: 'PDF herunterladen & versenden',
    description: 'Lade Rechnungen als PDF herunter oder versende sie direkt per E-Mail.',
    categoryId: 'invoices',
    tags: ['pdf', 'download', 'email', 'versenden'],
    searchKeywords: ['pdf', 'download', 'herunterladen', 'email', 'versenden', 'schicken'],
    difficulty: 'beginner',
    estimatedTime: '2 Min',
    relatedFeatures: [{ label: 'Rechnungen', href: '/invoices' }],
  },
  // Team
  {
    id: 'team-1',
    title: 'Teammitglieder einladen',
    description: 'Lade Kollegen per E-Mail ein und arbeitet gemeinsam.',
    categoryId: 'team',
    tags: ['team', 'einladen', 'mitglieder'],
    searchKeywords: ['team', 'einladen', 'mitglied', 'kollege', 'hinzufügen'],
    difficulty: 'beginner',
    estimatedTime: '2 Min',
    relatedFeatures: [{ label: 'Team verwalten', href: '/team' }],
    steps: [
      {
        title: 'Team-Seite öffnen',
        description: 'Klicke oben rechts auf dein Profil und wähle "Team verwalten".',
        action: { label: 'Team öffnen', href: '/team' },
      },
      {
        title: 'E-Mail eingeben',
        description: 'Gib die E-Mail-Adresse deines Kollegen ein.',
      },
      {
        title: 'Rolle auswählen',
        description: 'Wähle "Admin" (voller Zugriff) oder "Mitglied" (eingeschränkter Zugriff).',
      },
      {
        title: 'Einladung senden',
        description: 'Klicke auf "Einladen". Dein Kollege erhält eine E-Mail mit einem Link.',
      },
    ],
  },
  // Troubleshooting
  {
    id: 'trouble-1',
    title: 'Synchronisierung funktioniert nicht',
    description: 'Was du tun kannst, wenn dein Shop nicht synchronisiert.',
    categoryId: 'troubleshooting',
    tags: ['sync', 'fehler', 'problem', 'verbindung'],
    searchKeywords: ['sync', 'synchronisierung', 'funktioniert', 'nicht', 'fehler', 'problem'],
    difficulty: 'intermediate',
    estimatedTime: '5 Min',
    relatedFeatures: [{ label: 'Zahlungswege prüfen', href: '/settings/channels' }],
    steps: [
      {
        title: 'API-Schlüssel prüfen',
        description: 'Stelle sicher, dass deine API-Schlüssel korrekt eingegeben sind und "Lesen/Schreiben"-Berechtigung haben.',
      },
      {
        title: 'Shop-URL prüfen',
        description: 'Die URL muss mit https:// beginnen und darf keinen Slash am Ende haben.',
      },
      {
        title: 'Verbindung testen',
        description: 'Klicke auf "Verbindung testen". Die Fehlermeldung gibt dir Hinweise.',
        action: { label: 'Testen', href: '/settings/channels' },
      },
      {
        title: 'Support kontaktieren',
        description: 'Falls das Problem bestehen bleibt, kontaktiere unseren Support.',
      },
    ],
  },
  {
    id: 'trouble-2',
    title: 'Stripe Verifizierung',
    description: 'Was tun, wenn Stripe zusätzliche Dokumente anfordert.',
    categoryId: 'troubleshooting',
    tags: ['stripe', 'verifizierung', 'dokumente'],
    searchKeywords: ['stripe', 'verifizierung', 'dokument', 'ausweis', 'nachweis'],
    difficulty: 'intermediate',
    estimatedTime: '10 Min',
    relatedFeatures: [{ label: 'Stripe Status', href: '/settings/payment-providers' }],
  },
];

// FAQ Items
export const FAQ_ITEMS: FAQItem[] = [
  {
    id: 'faq-1',
    question: 'Wie verbinde ich meinen WooCommerce-Shop?',
    answer: 'Gehe zu Einstellungen → Zahlungswege und klicke auf "WooCommerce". Dort gibst du deine Shop-URL und die API-Schlüssel ein, die du in deinem WooCommerce unter Einstellungen → Erweitert → REST-API erstellen kannst. Wähle "Lesen/Schreiben" als Berechtigung.',
    categoryId: 'integrations',
    tags: ['woocommerce', 'shop', 'verbinden'],
  },
  {
    id: 'faq-2',
    question: 'Was ist der Unterschied zwischen "Nur synchronisieren" und "Mit Rechnungen"?',
    answer: '"Nur synchronisieren" importiert deine Buchungen aus WooCommerce, erstellt aber keine Rechnungen – ideal zum Testen oder wenn du Rechnungen woanders erstellst. "Mit Rechnungen" erstellt automatisch Rechnungen für neue Buchungen – perfekt, wenn du alles an einem Ort haben möchtest.',
    categoryId: 'integrations',
    tags: ['sync', 'rechnungen', 'modus'],
  },
  {
    id: 'faq-3',
    question: 'Wie richte ich Stripe für Kartenzahlungen ein?',
    answer: 'Klicke auf dem Dashboard auf "Stripe verbinden". Du wirst zu Stripe weitergeleitet, wo du ein neues Konto erstellst oder dich anmeldest. Nach der Verknüpfung kannst du sofort Kartenzahlungen empfangen.',
    categoryId: 'payments',
    tags: ['stripe', 'karte', 'einrichten'],
  },
  {
    id: 'faq-4',
    question: 'Wie kann ich Teammitglieder einladen?',
    answer: 'Klicke oben rechts auf dein Profil und wähle "Team verwalten". Dort kannst du neue Mitglieder per E-Mail einladen und ihnen verschiedene Rollen zuweisen.',
    categoryId: 'team',
    tags: ['team', 'einladen'],
  },
  {
    id: 'faq-5',
    question: 'Wo finde ich meine Rechnungen?',
    answer: 'Alle Rechnungen findest du unter "Rechnungen" in der Seitenleiste. Du kannst sie dort als PDF herunterladen oder direkt per E-Mail an deine Kunden senden.',
    categoryId: 'invoices',
    tags: ['rechnung', 'finden'],
  },
  {
    id: 'faq-6',
    question: 'Was passiert bei einem Fehler während der Synchronisierung?',
    answer: 'Keine Sorge! Fehlerhafte Buchungen werden übersprungen und in einem Protokoll erfasst. Du kannst die Synchronisierung jederzeit erneut starten – bereits importierte Buchungen werden nicht doppelt angelegt.',
    categoryId: 'troubleshooting',
    tags: ['fehler', 'sync'],
  },
  {
    id: 'faq-7',
    question: 'Kann ich mehrere Shops verbinden?',
    answer: 'Ja! Jede Organisation kann mehrere Shops verbinden. Erstelle einfach für jeden Shop einen eigenen Kanal unter Einstellungen → Zahlungswege.',
    categoryId: 'integrations',
    tags: ['mehrere', 'shops'],
  },
  {
    id: 'faq-8',
    question: 'Wie sicher sind meine Daten?',
    answer: 'Deine Daten werden verschlüsselt übertragen und auf sicheren Servern in Deutschland gespeichert. Wir erfüllen alle DSGVO-Anforderungen und speichern nur die notwendigen Informationen.',
    categoryId: 'getting-started',
    tags: ['sicherheit', 'dsgvo', 'daten'],
  },
  {
    id: 'faq-9',
    question: 'Wann erhalte ich mein Geld?',
    answer: 'Stripe überweist deine Einnahmen normalerweise innerhalb von 2-3 Werktagen auf dein Bankkonto. Den genauen Zeitplan und alle ausstehenden Auszahlungen siehst du in den Abrechnungen.',
    categoryId: 'payments',
    tags: ['auszahlung', 'geld', 'wann'],
  },
  {
    id: 'faq-10',
    question: 'Welche Gebühren fallen an?',
    answer: 'Unsere Gebühren sind all-inclusive und decken alle Kosten der Zahlungsabwicklung ab (Kreditkarten, SEPA, Apple Pay, etc.). Es fallen keine versteckten Kosten an. Die genaue Übersicht findest du in den Abrechnungen.',
    categoryId: 'payments',
    tags: ['gebühren', 'kosten'],
  },
];

// Helper functions
export function getArticlesByCategory(categoryId: string): HelpArticle[] {
  return HELP_ARTICLES.filter(a => a.categoryId === categoryId);
}

export function getCategoryById(id: string): HelpCategory | undefined {
  return HELP_CATEGORIES.find(c => c.id === id);
}

export function searchContent(query: string): {
  articles: HelpArticle[];
  faqs: FAQItem[];
} {
  const lowerQuery = query.toLowerCase().trim();
  if (!lowerQuery) return { articles: [], faqs: [] };

  const articles = HELP_ARTICLES.filter(article => 
    article.title.toLowerCase().includes(lowerQuery) ||
    article.description.toLowerCase().includes(lowerQuery) ||
    article.searchKeywords.some(k => k.toLowerCase().includes(lowerQuery)) ||
    article.tags.some(t => t.toLowerCase().includes(lowerQuery))
  );

  const faqs = FAQ_ITEMS.filter(faq =>
    faq.question.toLowerCase().includes(lowerQuery) ||
    faq.answer.toLowerCase().includes(lowerQuery) ||
    faq.tags.some(t => t.toLowerCase().includes(lowerQuery))
  );

  return { articles, faqs };
}

