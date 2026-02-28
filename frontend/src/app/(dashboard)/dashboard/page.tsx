'use client';

/**
 * Dashboard Page - Optimiert für Gesundheitsprofis
 * "Dein Tag auf einen Blick" - Übersichtlich und motivierend
 * 
 * REFACTORED: Nutzt React Query (useDashboardComplete) statt useState + useEffect
 */

import { useState, useCallback, useMemo, useEffect } from 'react';
import {
  Card, CardContent, CardHeader, CardTitle, CardDescription, 
  Button, Badge,
} from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth, useTenant } from '@/contexts/AppContext';
import { useDashboardComplete, useBalanceData } from '@/hooks/useDashboardData';
import { 
  Banknote, CheckCircle, AlertCircle, RefreshCw, Loader2, ExternalLink,
  CalendarCheck, Euro, TrendingUp, Sparkles, Download, FileText
} from 'lucide-react';
import { format } from 'date-fns';
import { de } from 'date-fns/locale';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { dashboardKeys } from '@/hooks/useDashboardData';
import { formatCurrency } from '@/lib/utils';
import dynamic from 'next/dynamic';

const StripeValuePropositionDialog = dynamic(
  () => import('@/components/StripeValuePropositionDialog').then(mod => mod.StripeValuePropositionDialog),
  { ssr: false }
);

const StripeRedirectOverlay = dynamic(
  () => import('@/components/StripeRedirectOverlay').then(mod => mod.StripeRedirectOverlay),
  { ssr: false }
);

interface StatCardProps {
  title: string;
  subtitle?: string;
  value: string | number;
  icon: React.ReactNode;
  accentColor?: string;
}

function StatCard({ title, subtitle, value, icon, accentColor }: StatCardProps) {
  return (
    <Card className="mojo-glass-card transition-all duration-300 hover:shadow-glow-primary">
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-muted-foreground mb-0.5">{title}</p>
            {subtitle && <p className="text-xs text-muted-foreground/70 mb-1">{subtitle}</p>}
            <h2 className="text-3xl font-semibold mojo-text-gradient-primary">{value}</h2>
          </div>
          <div className={`text-4xl ${accentColor || 'opacity-80'} transition-transform duration-300 hover:scale-110`}>
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function ExportCard({ onNavigate }: { onNavigate: (path: string) => void }) {
  return (
    <Card className="mojo-glass-card border-primary/20 bg-gradient-to-r from-primary/5 to-transparent">
      <CardContent className="p-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-xl bg-primary/10">
              <FileText className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h3 className="font-semibold">Bereit für deinen Steuerberater?</h3>
              <p className="text-sm text-muted-foreground">
                Exportiere alle Rechnungen mit einem Klick. GoBD-konform.
              </p>
            </div>
          </div>
          <Button onClick={() => onNavigate('/invoices')} className="shrink-0">
            <Download className="h-4 w-4 mr-2" />
            Zu den Rechnungen
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function EmptyDashboard({ onStartOnboarding }: { onStartOnboarding: () => void }) {
  const router = useRouter();

  const steps = [
    {
      title: 'Stripe verbinden',
      description: 'Richte dein Konto ein, um Zahlungen zu empfangen.',
      icon: <ExternalLink className="h-5 w-5" />,
      action: onStartOnboarding,
      label: 'Jetzt verbinden',
      primary: true,
    },
    {
      title: 'Produkt anlegen',
      description: 'Erstelle deine Behandlungen & Services.',
      icon: <Sparkles className="h-5 w-5" />,
      action: () => router.push('/products'),
      label: 'Produkt erstellen',
      primary: false,
    },
    {
      title: 'Erste Zahlung',
      description: 'Nimm deine erste Zahlung per Handy entgegen.',
      icon: <Euro className="h-5 w-5" />,
      action: () => router.push('/payments'),
      label: 'Zahlung starten',
      primary: false,
    },
  ];

  return (
    <Card className="mojo-glass-card">
      <CardContent className="p-8 sm:p-12">
        <div className="text-center mb-8">
          <div className="inline-flex p-4 rounded-full bg-primary/10 mb-6">
            <Sparkles className="h-10 w-10 text-primary" />
          </div>
          <h3 className="text-2xl font-semibold mb-3">
            Willkommen bei payments.mojo!
          </h3>
          <p className="text-muted-foreground max-w-md mx-auto">
            In 3 Schritten startklar: Stripe verbinden, Produkt anlegen, erste Zahlung entgegennehmen.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-3 max-w-2xl mx-auto">
          {steps.map((step, idx) => (
            <div key={idx} className="flex flex-col items-center text-center p-4 rounded-xl border border-border/50 bg-muted/30">
              <div className={`p-3 rounded-full mb-3 ${step.primary ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground'}`}>
                {step.icon}
              </div>
              <h4 className="font-medium text-sm mb-1">{step.title}</h4>
              <p className="text-xs text-muted-foreground mb-3">{step.description}</p>
              <Button
                size="sm"
                variant={step.primary ? 'default' : 'outline'}
                onClick={step.action}
                className="w-full"
              >
                {step.label}
              </Button>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { activeTenant, isPlatformView } = useTenant();
  
  const [onboarding, setOnboarding] = useState(false);
  const [showValueDialog, setShowValueDialog] = useState(false);
  const [showRedirectOverlay, setShowRedirectOverlay] = useState(false);
  const [stripeRedirectUrl, setStripeRedirectUrl] = useState<string | null>(null);
  

  // React Query - Ein Hook für alle Dashboard-Daten
  const { data, isLoading, refetch } = useDashboardComplete();
  
  const stats = data?.stats ?? { totalOrders: 0, totalPayments: 0, totalRevenue: 0, todayRevenue: 0, todayOrders: 0 };
  const tenantInfo = data?.tenant ?? null;
  const balanceData = data?.balance ?? null;

  // Stripe Status
  const stripeStatus = tenantInfo?.stripe_onboarding_status;
  const stripeFullyComplete = stripeStatus?.details_submitted && 
    stripeStatus?.charges_enabled && 
    stripeStatus?.payouts_enabled;
  const stripeOnboardingStarted = tenantInfo?.stripe_connected_account_id && !stripeFullyComplete;

  // Get tenant ID for specific tenant API calls
  const getBackendTenantId = useCallback(() => {
    if (!activeTenant || isPlatformView) return null;
    return activeTenant.id || null;
  }, [activeTenant, isPlatformView]);

  // Start Stripe onboarding
  const handleStartOnboarding = useCallback(() => {
    const tenantId = getBackendTenantId();
    if (!tenantId) {
      router.push('/team');
      return;
    }
    setShowValueDialog(true);
  }, [getBackendTenantId, router]);

  const handleContinueToStripe = useCallback(async () => {
    const tenantId = getBackendTenantId();
    if (!tenantId) {
      router.push('/team');
      return;
    }
    
    try {
      setOnboarding(true);
      const response = await api.post<{ onboarding_url: string }>(`tenants/${tenantId}/onboard`, {
        return_url: `${window.location.origin}/dashboard`,
        refresh_url: `${window.location.origin}/dashboard`,
      });
      
      if (response.onboarding_url) {
        // Speichere URL und zeige schönen Redirect-Overlay
        setStripeRedirectUrl(response.onboarding_url);
        setShowRedirectOverlay(true);
      }
    } catch (error) {
      console.error('Error starting Stripe onboarding:', error);
      setOnboarding(false);
    }
  }, [getBackendTenantId, router]);

  // Callback für den Overlay - führt den eigentlichen Redirect durch
  const handleStripeRedirect = useCallback(() => {
    if (stripeRedirectUrl) {
      window.location.href = stripeRedirectUrl;
    }
  }, [stripeRedirectUrl]);

  // Refresh balance
  const refreshBalance = useCallback(async () => {
    await queryClient.invalidateQueries({ 
      queryKey: dashboardKeys.complete(activeTenant?.id || 'none') 
    });
  }, [queryClient, activeTenant?.id]);

  // Check if dashboard has data
  const hasData = stats.totalOrders > 0 || stats.totalPayments > 0;

  return (
    <div className="flex flex-col space-y-6">
      {/* Header */}
      <div className="flex flex-col space-y-2">
        <div className="flex items-center justify-between">
          <div>
            {user && (
              <p className="text-lg text-muted-foreground mb-2">
                Hallo, <span className="font-semibold text-foreground">
                  {(user.first_name || user.last_name)
                    ? `${user.first_name || ''} ${user.last_name || ''}`.trim()
                    : user.name || user.email || 'User'}
                </span>! 👋
              </p>
            )}
            <p className="text-muted-foreground">
              {isPlatformView
                ? 'Übersicht aller Buchungen und Zahlungen'
                : activeTenant
                  ? `Hey! So läuft es bei ${activeTenant.name}`
                  : 'Alles Wichtige für dich zusammengefasst'}
            </p>
          </div>
        </div>
      </div>

      {isLoading ? (
        <Card className="mojo-glass-card">
          <CardContent className="p-12 text-center">
            <div className="inline-block">
              <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
            <p className="mt-6 text-muted-foreground">Lade deinen Überblick...</p>
          </CardContent>
        </Card>
      ) : !hasData && !isPlatformView ? (
        <EmptyDashboard onStartOnboarding={handleStartOnboarding} />
      ) : (
        <>
          {hasData && !isPlatformView && <ExportCard onNavigate={(path) => router.push(path)} />}
          
          {/* KPI Cards */}
          <div data-tour="stats-cards" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <StatCard
              title="Heute"
              subtitle="Buchungen"
              value={stats.todayOrders}
              icon={<CalendarCheck className="h-8 w-8" />}
              accentColor="text-blue-500"
            />
            <StatCard
              title="Heute"
              subtitle="Einnahmen"
              value={formatCurrency(stats.todayRevenue)}
              icon={<Euro className="h-8 w-8" />}
              accentColor="text-green-500"
            />
            <StatCard
              title="Gesamt"
              subtitle="Buchungen"
              value={stats.totalOrders}
              icon="📅"
            />
            <StatCard
              title="Dein Umsatz"
              subtitle="Gesamt"
              value={formatCurrency(stats.totalRevenue)}
              icon={<TrendingUp className="h-8 w-8" />}
              accentColor="text-purple-500"
            />
          </div>

          {/* Payout Preview Card */}
          {user && activeTenant && (
            <Card data-tour="payout-preview" className="mojo-glass-card">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Banknote className="h-5 w-5 text-green-600" />
                    <CardTitle>Wann kommt dein Geld?</CardTitle>
                  </div>
                  {(isPlatformView || tenantInfo?.stripe_connected_account_id) && (
                    <Button variant="ghost" size="sm" onClick={refreshBalance}>
                      <RefreshCw className="h-4 w-4" />
                    </Button>
                  )}
                </div>
                <CardDescription>
                  {isPlatformView 
                    ? 'Übersicht deines Parent Stripe Accounts'
                    : 'Übersicht deiner Auszahlungen von Stripe'}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {!tenantInfo?.stripe_connected_account_id && !isPlatformView ? (
                  <div className="text-center py-8">
                    <div className="mx-auto w-12 h-12 rounded-full bg-muted flex items-center justify-center mb-4">
                      <AlertCircle className="h-6 w-6 text-muted-foreground" />
                    </div>
                    <h3 className="font-medium mb-2">Stripe verbinden</h3>
                    <p className="text-sm text-muted-foreground mb-4 max-w-md mx-auto">
                      Verbinde dein Konto mit Stripe, um Zahlungen zu empfangen und Auszahlungen zu sehen.
                    </p>
                    <Button onClick={handleStartOnboarding} disabled={onboarding}>
                      {onboarding ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Wird verbunden...
                        </>
                      ) : (
                        <>
                          <ExternalLink className="mr-2 h-4 w-4" />
                          Mit Stripe verbinden
                        </>
                      )}
                    </Button>
                  </div>
                ) : balanceData ? (
                  <div className="grid gap-4 md:grid-cols-3">
                    <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
                      <div className="flex items-center gap-2 mb-2">
                        <CheckCircle className="h-4 w-4 text-green-600" />
                        <p className="text-sm font-medium text-green-700 dark:text-green-400">Verfügbar</p>
                      </div>
                      <p className="text-2xl font-bold text-green-600 dark:text-green-400">
                        {balanceData.balance.available.length > 0
                          ? formatCurrency(balanceData.balance.available[0].amount, balanceData.balance.available[0].currency)
                          : formatCurrency(0)}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">Kann jetzt ausgezahlt werden</p>
                    </div>
                    
                    <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg border border-yellow-200 dark:border-yellow-800">
                      <div className="flex items-center gap-2 mb-2">
                        <AlertCircle className="h-4 w-4 text-yellow-600" />
                        <p className="text-sm font-medium text-yellow-700 dark:text-yellow-400">Unterwegs</p>
                      </div>
                      <p className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">
                        {balanceData.balance.pending.length > 0
                          ? formatCurrency(balanceData.balance.pending[0].amount, balanceData.balance.pending[0].currency)
                          : formatCurrency(0)}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">Wird bald verfügbar</p>
                    </div>

                    <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
                      <div className="flex items-center gap-2 mb-2">
                        <Banknote className="h-4 w-4 text-blue-600" />
                        <p className="text-sm font-medium text-blue-700 dark:text-blue-400">Nächste Auszahlung</p>
                      </div>
                      {balanceData.upcoming_payouts.length > 0 ? (
                        <>
                          <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                            {formatCurrency(balanceData.upcoming_payouts[0].amount, balanceData.upcoming_payouts[0].currency)}
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">
                            Kommt am {format(new Date(balanceData.upcoming_payouts[0].arrival_date), 'dd. MMMM', { locale: de })}
                          </p>
                        </>
                      ) : (
                        <>
                          <p className="text-xl font-medium text-muted-foreground">—</p>
                          <p className="text-xs text-muted-foreground mt-1">Noch keine geplant</p>
                        </>
                      )}
                    </div>
                  </div>
                ) : stripeOnboardingStarted ? (
                  <div className="text-center py-8">
                    <div className="mx-auto w-12 h-12 rounded-full bg-yellow-100 dark:bg-yellow-900/30 flex items-center justify-center mb-4">
                      <AlertCircle className="h-6 w-6 text-yellow-600" />
                    </div>
                    <h3 className="font-medium mb-2">Fast geschafft!</h3>
                    <p className="text-sm text-muted-foreground mb-4 max-w-md mx-auto">
                      Schließe die Stripe-Einrichtung ab, um Auszahlungen zu erhalten.
                    </p>
                    <Button onClick={handleStartOnboarding} disabled={onboarding}>
                      {onboarding ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Wird geladen...
                        </>
                      ) : (
                        <>
                          <ExternalLink className="mr-2 h-4 w-4" />
                          Einrichtung fortsetzen
                        </>
                      )}
                    </Button>
                  </div>
                ) : (
                  <div className="text-center text-muted-foreground py-4">
                    <p>Daten konnten nicht geladen werden.</p>
                    <Button variant="link" onClick={refreshBalance} className="mt-2">
                      Nochmal versuchen
                    </Button>
                  </div>
                )}

                {/* Upcoming Payouts List */}
                {balanceData && balanceData.upcoming_payouts.length > 1 && (
                  <div className="mt-6 border-t pt-4">
                    <h4 className="font-medium mb-3">Weitere geplante Auszahlungen</h4>
                    <div className="space-y-2">
                      {balanceData.upcoming_payouts.slice(1).map((payout) => (
                        <div key={payout.id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                          <div>
                            <p className="font-medium">
                              {formatCurrency(payout.amount, payout.currency)}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {format(new Date(payout.arrival_date), 'dd. MMMM yyyy', { locale: de })}
                            </p>
                          </div>
                          <Badge variant="secondary">{payout.status}</Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Motivating message */}
          {hasData && !isPlatformView && stats.todayOrders > 0 && (
            <Card className="mojo-glass-card bg-gradient-to-r from-green-500/10 to-transparent border-green-500/20">
              <CardContent className="p-6">
                <div className="flex items-center gap-4">
                  <div className="p-3 rounded-xl bg-green-500/20">
                    <TrendingUp className="h-6 w-6 text-green-500" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-green-600 dark:text-green-400">
                      Läuft bei dir! 🎉
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      Heute schon {stats.todayOrders} {stats.todayOrders === 1 ? 'Buchung' : 'Buchungen'} – 
                      das sind {formatCurrency(stats.todayRevenue)} Einnahmen.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}

      <StripeValuePropositionDialog
        open={showValueDialog}
        onOpenChange={setShowValueDialog}
        onContinue={handleContinueToStripe}
      />

      <StripeRedirectOverlay
        isVisible={showRedirectOverlay}
        onRedirect={handleStripeRedirect}
      />
    </div>
  );
}
