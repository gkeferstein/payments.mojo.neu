'use client';

/**
 * Help & Documentation Page - Redesigned
 * Intelligente, kontextbezogene Hilfe für payments.mojo
 * 
 * Features:
 * - Intelligente Suche mit Autocomplete
 * - Kontextbezogene Hilfe basierend auf Onboarding-Status
 * - Kategorien mit Artikeln
 * - FAQ-Sektion
 * - Quick Actions
 */

import { useState, useEffect } from 'react';
import { 
  Card, CardContent, CardHeader, CardTitle, CardDescription,
  Button, Badge,
} from '@/components/ui';
import { 
  BookOpen, MessageSquare, ExternalLink, Lightbulb,
  HelpCircle, ChevronRight, ArrowRight, Sparkles, Shield, CheckCircle2
} from 'lucide-react';
import Link from 'next/link';
import { useTenant } from '@/contexts/AppContext';
import { api } from '@/lib/api';

// Components
import { UnifiedHelpSearch } from './components/UnifiedHelpSearch';
import { HelpContextual } from './components/HelpContextual';
import { HelpCategoryGrid } from './components/HelpCategoryGrid';
import { HelpArticleCard, HelpArticleDetail } from './components/HelpArticleCard';
import { HelpQuickActions } from './components/HelpQuickActions';
import { HelpFAQ } from './components/HelpFAQ';

// Data
import { 
  HELP_CATEGORIES, 
  QUICK_ACTIONS, 
  HELP_ARTICLES, 
  FAQ_ITEMS,
  HelpArticle,
  FAQItem,
  HelpCategory,
  getArticlesByCategory,
} from './data/help-content';

// View modes
type ViewMode = 'home' | 'category' | 'article' | 'faq';

interface OnboardingStatus {
  charges_enabled: boolean;
  payouts_enabled: boolean;
  details_submitted: boolean;
}

export default function HelpPage() {
  const { activeTenant } = useTenant();
  
  // View state
  const [viewMode, setViewMode] = useState<ViewMode>('home');
  const [selectedCategory, setSelectedCategory] = useState<HelpCategory | null>(null);
  const [selectedArticle, setSelectedArticle] = useState<HelpArticle | null>(null);
  const [selectedFAQ, setSelectedFAQ] = useState<string | null>(null);
  
  // Onboarding status for contextual help
  const [isStripeConnected, setIsStripeConnected] = useState(false);
  const [hasShopConnected, setHasShopConnected] = useState(false);
  
  // Fetch onboarding status
  useEffect(() => {
    const fetchStatus = async () => {
      if (!activeTenant?.id) return;
      
      try {
        // Check Stripe status
        const statusData = await api.get<OnboardingStatus>(`tenants/${activeTenant.id}/status`);
        setIsStripeConnected(statusData?.charges_enabled && statusData?.payouts_enabled || false);
      } catch {
        // Not connected
        setIsStripeConnected(false);
      }

      try {
        // Check if any channels exist
        const channels = await api.get<Array<Record<string, unknown>>>(`tenants/${activeTenant.id}/channels`);
        setHasShopConnected(Array.isArray(channels) && channels.length > 0);
      } catch {
        setHasShopConnected(false);
      }
    };
    
    fetchStatus();
  }, [activeTenant?.id]);

  // Navigation handlers
  const handleSelectCategory = (category: HelpCategory) => {
    setSelectedCategory(category);
    setViewMode('category');
  };

  const handleSelectArticle = (article: HelpArticle) => {
    setSelectedArticle(article);
    setViewMode('article');
  };

  const handleSelectFAQ = (faq: FAQItem) => {
    setSelectedFAQ(faq.id);
    setViewMode('faq');
  };

  const handleBack = () => {
    if (viewMode === 'article') {
      if (selectedCategory) {
        setViewMode('category');
      } else {
        setViewMode('home');
      }
      setSelectedArticle(null);
    } else if (viewMode === 'category' || viewMode === 'faq') {
      setViewMode('home');
      setSelectedCategory(null);
      setSelectedFAQ(null);
    }
  };

  // Get popular articles (first 4)
  const popularArticles = HELP_ARTICLES.slice(0, 4);

  // Render based on view mode
  if (viewMode === 'article' && selectedArticle) {
    return (
      <div className="flex flex-col space-y-8 max-w-4xl mx-auto">
        <HelpArticleDetail article={selectedArticle} onBack={handleBack} />
        
        {/* Support CTA */}
        <SupportCard />
      </div>
    );
  }

  if (viewMode === 'category' && selectedCategory) {
    const categoryArticles = getArticlesByCategory(selectedCategory.id);
    
    return (
      <div className="flex flex-col space-y-8 max-w-4xl mx-auto">
        {/* Back & Header */}
        <div>
          <button
            onClick={handleBack}
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-4"
          >
            <ChevronRight className="h-4 w-4 rotate-180" />
            Zurück zur Übersicht
          </button>
          
          <div className="flex items-center gap-3">
            <div className={`w-12 h-12 rounded-xl ${selectedCategory.bgColor} flex items-center justify-center`}>
              <div className={selectedCategory.color}>
                <BookOpen className="w-6 h-6" />
              </div>
            </div>
            <div>
              <h1 className="text-3xl font-bold">{selectedCategory.title}</h1>
              <p className="text-muted-foreground">{selectedCategory.description}</p>
            </div>
          </div>
        </div>

        {/* Articles Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {categoryArticles.map(article => (
            <HelpArticleCard
              key={article.id}
              article={article}
              onClick={() => handleSelectArticle(article)}
            />
          ))}
        </div>

        {categoryArticles.length === 0 && (
          <Card className="mojo-glass-card">
            <CardContent className="p-8 text-center">
              <p className="text-muted-foreground">
                Noch keine Artikel in dieser Kategorie.
              </p>
            </CardContent>
          </Card>
        )}

        {/* Support CTA */}
        <SupportCard />
      </div>
    );
  }

  // Home view
  return (
    <div className="flex flex-col space-y-8 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-col space-y-3">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-primary/10">
            <BookOpen className="w-6 h-6 text-primary" />
          </div>
          <Badge variant="outline" className="text-xs">Hilfe & Dokumentation</Badge>
        </div>
        <h1 className="text-4xl font-bold mojo-text-gradient">
          Wie können wir dir helfen?
        </h1>
        <p className="text-lg text-muted-foreground">
          Finde Antworten, Anleitungen und Tipps für payments.mojo
        </p>
      </div>

      {/* Unified Search (Local + AI) */}
      <UnifiedHelpSearch 
        onSelectArticle={handleSelectArticle}
        onSelectFAQ={handleSelectFAQ}
      />

      {/* Contextual Help */}
      <HelpContextual
        isStripeConnected={isStripeConnected}
        hasShopConnected={hasShopConnected}
        hasTeamMembers={false}
        hasInvoices={false}
      />

      {/* Quick Actions */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-primary" />
          <h2 className="text-lg font-semibold">Schnellzugriff</h2>
        </div>
        <HelpQuickActions actions={QUICK_ACTIONS} />
      </div>

      {/* Categories */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Lightbulb className="w-5 h-5 text-amber-500" />
          <h2 className="text-lg font-semibold">Themen durchsuchen</h2>
        </div>
        <HelpCategoryGrid 
          categories={HELP_CATEGORIES}
          onSelectCategory={handleSelectCategory}
        />
      </div>

      {/* Popular Articles */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-blue-500" />
            <h2 className="text-lg font-semibold">Beliebte Artikel</h2>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {popularArticles.map(article => (
            <HelpArticleCard
              key={article.id}
              article={article}
              onClick={() => handleSelectArticle(article)}
              compact
            />
          ))}
        </div>
      </div>

      {/* FAQ */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <HelpCircle className="w-5 h-5 text-amber-500" />
          <h2 className="text-lg font-semibold">Häufige Fragen</h2>
        </div>
        <HelpFAQ 
          faqs={FAQ_ITEMS}
          maxItems={5}
          expandedId={selectedFAQ}
          onToggle={(id) => setSelectedFAQ(selectedFAQ === id ? null : id)}
        />
        {FAQ_ITEMS.length > 5 && (
          <Button 
            variant="ghost" 
            className="w-full"
            onClick={() => setSelectedFAQ(null)}
          >
            Alle FAQs anzeigen ({FAQ_ITEMS.length})
          </Button>
        )}
      </div>

      {/* External Resources */}
      <Card className="mojo-glass-card">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <ExternalLink className="w-5 h-5 text-primary" />
            </div>
            <div>
              <CardTitle className="text-lg">Externe Ressourcen</CardTitle>
              <CardDescription>Hilfreiche Links</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid sm:grid-cols-2 gap-4">
            <ExternalResourceLink
              title="WooCommerce API Docs"
              description="Offizielle Dokumentation"
              href="https://woo.com/document/woocommerce-rest-api/"
              icon="🛒"
            />
            <ExternalResourceLink
              title="Stripe Dokumentation"
              description="Zahlungen & Auszahlungen"
              href="https://stripe.com/docs"
              icon="💳"
            />
          </div>
        </CardContent>
      </Card>

      {/* Support CTA */}
      <SupportCard />

      {/* KI-Sicherheitshinweis */}
      <Card className="mojo-glass-card border-primary/30 bg-primary/5">
        <CardContent className="p-6">
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-xl bg-primary/10 shrink-0">
              <Shield className="w-6 h-6 text-primary" />
            </div>
            <div className="flex-1">
              <h3 className="text-lg font-semibold mb-2 flex items-center gap-2">
                <span>🔒 Deine Sicherheit steht an erster Stelle</span>
              </h3>
              <p className="text-sm text-muted-foreground mb-4 leading-relaxed">
                Wir nutzen KI-gestützte Hilfe, um dir bessere Antworten zu geben. Dabei legen wir größten Wert auf deine Privatsphäre und Datensicherheit:
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-foreground">Automatischer PII-Filter</p>
                    <p className="text-xs text-muted-foreground">E-Mails, Telefonnummern, Kreditkarten werden automatisch entfernt</p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-foreground">Nur aggregierte Daten</p>
                    <p className="text-xs text-muted-foreground">Die KI sieht nur Statistiken, niemals persönliche Kundendaten</p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-foreground">Tenant-Isolation</p>
                    <p className="text-xs text-muted-foreground">Jeder sieht nur seine eigenen Daten, strikt getrennt</p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-foreground">Vollständiges Audit-Logging</p>
                    <p className="text-xs text-muted-foreground">Alle Anfragen werden protokolliert (30 Tage Retention)</p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-foreground">Keine Datennutzung für Training</p>
                    <p className="text-xs text-muted-foreground">Deine Daten werden explizit nicht für KI-Training verwendet</p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-foreground">DSGVO-konform</p>
                    <p className="text-xs text-muted-foreground">Alle Daten werden in Deutschland gespeichert und verarbeitet</p>
                  </div>
                </div>
              </div>
              <div className="pt-4 border-t border-border/50">
                <p className="text-xs text-muted-foreground">
                  <strong className="text-foreground">Transparenz:</strong> Du kannst jederzeit nachvollziehen, welche Daten verwendet wurden. 
                  Bei Fragen zur Datensicherheit kontaktiere uns gerne unter{' '}
                  <a href="mailto:support@mojo-institut.de" className="text-primary hover:underline">
                    support@mojo-institut.de
                  </a>
                  .
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Footer */}
      <p className="text-center text-sm text-muted-foreground pb-4">
        Du bist auf dem besten Weg! Bei Fragen sind wir immer für dich da. 💪
      </p>
    </div>
  );
}

// Support Card Component
function SupportCard() {
  return (
    <Card className="mojo-glass-card border-primary/30">
      <CardContent className="p-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center">
            <MessageSquare className="w-7 h-7 text-primary" />
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-semibold mb-1">Brauchst du persönliche Unterstützung?</h3>
            <p className="text-muted-foreground text-sm">
              Wir sind für dich da! Schreib uns und wir helfen dir gerne weiter.
            </p>
          </div>
          <a href="mailto:support@mojo-institut.de">
            <Button className="gap-2 shrink-0">
              <MessageSquare className="w-4 h-4" />
              Support kontaktieren
            </Button>
          </a>
        </div>
      </CardContent>
    </Card>
  );
}

// External Resource Link Component
function ExternalResourceLink({ 
  title, 
  description, 
  href, 
  icon 
}: { 
  title: string; 
  description: string; 
  href: string; 
  icon: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-3 p-3 rounded-lg border border-border/50 hover:border-primary/50 hover:bg-muted/30 transition-all group"
    >
      <span className="text-2xl">{icon}</span>
      <div className="flex-1 min-w-0">
        <div className="font-medium text-sm">{title}</div>
        <div className="text-xs text-muted-foreground">{description}</div>
      </div>
      <ExternalLink className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
    </a>
  );
}
