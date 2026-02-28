'use client';

/**
 * Statements Page - Monatliche Abrechnungen
 * Übersichtliche Darstellung aller Gebühren und Auszahlungen
 * GoBD-konforme Monatsabrechnungen für deutsche Tenants
 * 
 * Features:
 * - Current Month Live-Daten
 * - Stripe Auszahlungsvorschau
 * - Vergangene Monate mit PDF-Download
 * - Bulk-ZIP-Export für Steuerberater
 * - CSV-Export für Buchhaltung
 * - YTD-Jahresübersicht mit Trend
 * - Mobile-optimiertes Card-Layout
 */

import { useState, useMemo } from 'react';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  Badge,
  Button,
  Skeleton,
} from '@/components/ui';
import { toast } from '@/components/ui/use-toast';
import { api } from '@/lib/api';
import { useAuth } from '@/contexts/AppContext';
import { useTenant } from '@/contexts/AppContext';
import { useStatements, useCurrentMonth, useBalance, useOnboardingStatus, type StatementSummary, type CurrentMonthData, type BalanceData, type OnboardingStatus } from '@/hooks/useStatementsData';
import { useRouter } from 'next/navigation';
import {
  Download,
  FileText,
  Euro,
  TrendingUp,
  TrendingDown,
  Receipt,
  CheckCircle,
  Calendar,
  ArrowRight,
  Wallet,
  Clock,
  AlertCircle,
  ExternalLink,
  FileSpreadsheet,
  FolderArchive,
  Loader2,
} from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

// ============================================================================
// YTD Summary Card - Jahresübersicht mit Trend
// ============================================================================

function YearToDateCard({ statements }: { statements: StatementSummary[] }) {
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1;
  
  // YTD Berechnung (aktuelles Jahr)
  const ytdStatements = statements.filter(s => {
    const [year] = s.period.split('-').map(Number);
    return year === currentYear;
  });
  
  const ytdTotals = ytdStatements.reduce(
    (acc, s) => ({
      gross: acc.gross + s.gross_revenue,
      fees: acc.fees + s.platform_fee_total,
      net: acc.net + s.net_payout,
      count: acc.count + s.transaction_count,
    }),
    { gross: 0, fees: 0, net: 0, count: 0 }
  );

  // Vorjahr zum gleichen Zeitpunkt
  const lastYearStatements = statements.filter(s => {
    const [year, month] = s.period.split('-').map(Number);
    return year === currentYear - 1 && month <= currentMonth;
  });
  
  const lastYearTotals = lastYearStatements.reduce(
    (acc, s) => ({
      gross: acc.gross + s.gross_revenue,
      net: acc.net + s.net_payout,
    }),
    { gross: 0, net: 0 }
  );

  // Wachstumsberechnung
  const hasLastYearData = lastYearTotals.net > 0;
  const growthPercent = hasLastYearData 
    ? ((ytdTotals.net - lastYearTotals.net) / lastYearTotals.net) * 100 
    : 0;

  // Wenn keine Daten, nicht anzeigen
  if (ytdTotals.count === 0) {
    return null;
  }

  return (
    <Card className="mojo-glass-card border-primary/20 bg-gradient-to-r from-primary/5 to-transparent">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-primary/10">
              <TrendingUp className="h-5 w-5 text-primary" />
            </div>
            <CardTitle className="text-lg">Jahresübersicht {currentYear}</CardTitle>
          </div>
          {hasLastYearData && (
            <Badge 
              className={`${growthPercent >= 0 ? 'bg-green-500/10 text-green-700 border-green-500/30' : 'bg-red-500/10 text-red-700 border-red-500/30'}`}
              variant="outline"
            >
              {growthPercent >= 0 ? <TrendingUp className="h-3 w-3 mr-1" /> : <TrendingDown className="h-3 w-3 mr-1" />}
              {growthPercent >= 0 ? '+' : ''}{growthPercent.toFixed(1)}% vs. Vorjahr
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div>
            <p className="text-xs text-muted-foreground">Bruttoumsatz YTD</p>
            <p className="text-xl font-bold">{formatCurrency(ytdTotals.gross)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Gebühren YTD</p>
            <p className="text-xl font-bold text-red-500">-{formatCurrency(ytdTotals.fees)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Netto YTD</p>
            <p className="text-xl font-bold text-green-500">{formatCurrency(ytdTotals.net)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Transaktionen YTD</p>
            <p className="text-xl font-bold">{ytdTotals.count}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ============================================================================
// Current Month Card
// ============================================================================

function CurrentMonthCard({ data }: { data: CurrentMonthData | null }) {
  if (!data) {
    return (
      <Card className="mojo-glass-card">
        <CardContent className="p-6">
          <Skeleton className="h-40 w-full" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="mojo-glass-card overflow-hidden">
      <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-bl from-primary/10 to-transparent rounded-full -mr-32 -mt-32" />
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-xl">Aktueller Monat</CardTitle>
            <CardDescription>Live-Übersicht deiner Einnahmen</CardDescription>
          </div>
          <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20">
            {data.days_remaining} Tage verbleibend
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Bruttoumsatz */}
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground flex items-center gap-2">
              <Euro className="h-4 w-4" />
              Bruttoumsatz
            </p>
            <p className="text-3xl font-bold mojo-text-gradient-primary">
              {formatCurrency(data.gross_revenue)}
            </p>
            <p className="text-xs text-muted-foreground">
              {data.transaction_count} Transaktionen
            </p>
          </div>

          {/* Pfeil */}
          <div className="hidden md:flex items-center justify-center">
            <div className="flex flex-col items-center gap-2">
              <div className="p-3 rounded-full bg-muted">
                <ArrowRight className="h-5 w-5 text-muted-foreground" />
              </div>
              <div className="text-center">
                <p className="text-xs text-muted-foreground">Zahlungsgebühr</p>
                <p className="text-sm font-medium text-red-500">
                  -{formatCurrency(data.platform_fee_total)}
                </p>
              </div>
            </div>
          </div>

          {/* Auszahlung */}
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-green-500" />
              Deine Auszahlung
            </p>
            <p className="text-3xl font-bold text-green-500">
              {formatCurrency(data.net_payout)}
            </p>
            <p className="text-xs text-muted-foreground">
              All-inclusive, keine versteckten Kosten
            </p>
          </div>
        </div>

        {/* Mobile: Fee breakdown */}
        <div className="md:hidden mt-4 p-4 rounded-lg bg-muted/50">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Zahlungsgebühr</span>
            <span className="text-sm font-medium text-red-500">
              -{formatCurrency(data.platform_fee_total)}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ============================================================================
// Stripe Payouts Card
// ============================================================================

function StripePayoutsCard({ 
  balanceData, 
  onboardingStatus,
  loading, 
  onOnboardClick 
}: { 
  balanceData: BalanceData | null; 
  onboardingStatus: OnboardingStatus | null;
  loading: boolean;
  onOnboardClick: () => void;
}) {
  if (loading) {
    return (
      <Card className="mojo-glass-card">
        <CardContent className="p-6">
          <Skeleton className="h-32 w-full" />
        </CardContent>
      </Card>
    );
  }

  // Check if onboarding is complete
  const isOnboardingComplete = onboardingStatus?.charges_enabled && 
                                onboardingStatus?.payouts_enabled && 
                                onboardingStatus?.details_submitted;

  // No Stripe account connected OR onboarding not complete
  if (!balanceData || !isOnboardingComplete) {
    const isInProgress = onboardingStatus && (
      onboardingStatus.details_submitted || 
      onboardingStatus.charges_enabled || 
      onboardingStatus.payouts_enabled
    );

    return (
      <Card className="mojo-glass-card border-amber-500/30 bg-amber-500/5">
        <CardContent className="p-6">
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-xl bg-amber-500/10">
              <AlertCircle className="h-6 w-6 text-amber-500" />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold mb-2">
                {isInProgress ? 'Stripe Onboarding in Bearbeitung' : 'Stripe Onboarding erforderlich'}
              </h3>
              <p className="text-sm text-muted-foreground mb-4">
                {isInProgress 
                  ? 'Schließe dein Stripe-Onboarding ab, um Informationen zu deinen Auszahlungen zu sehen.'
                  : 'Verbinde dein Stripe-Konto, um Informationen zu deinen Auszahlungen zu sehen.'
                }
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={onOnboardClick}
                className="border-primary/50 text-primary hover:bg-primary/10"
              >
                <ExternalLink className="h-4 w-4 mr-2" />
                {isInProgress ? 'Onboarding fortsetzen' : 'Stripe verbinden'}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  const upcomingPayouts = balanceData.upcoming_payouts || [];
  const nextPayout = upcomingPayouts[0];

  if (upcomingPayouts.length === 0) {
    return (
      <Card className="mojo-glass-card">
        <CardContent className="p-6">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-xl bg-muted">
              <Wallet className="h-6 w-6 text-muted-foreground" />
            </div>
            <div>
              <h3 className="font-semibold mb-1">Nächste Auszahlungen</h3>
              <p className="text-sm text-muted-foreground">
                Derzeit sind keine geplanten Auszahlungen vorhanden.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="mojo-glass-card border-primary/20">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-xl bg-primary/10">
              <Wallet className="h-6 w-6 text-primary" />
            </div>
            <div>
              <CardTitle className="text-lg">Nächste Stripe-Auszahlungen</CardTitle>
              <CardDescription>Geplante Auszahlungen auf dein Bankkonto</CardDescription>
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {nextPayout && (
          <div className="p-4 rounded-xl bg-primary/5 border border-primary/20">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Clock className="h-5 w-5 text-primary" />
                <span className="font-semibold">Nächste Auszahlung</span>
              </div>
              <Badge variant="outline" className="bg-primary/10 text-primary border-primary/30">
                {new Date(nextPayout.arrival_date).toLocaleDateString('de-DE', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </Badge>
            </div>
            <p className="text-3xl font-bold mojo-text-gradient-primary">
              {formatCurrency(nextPayout.amount / 100, nextPayout.currency.toUpperCase())}
            </p>
            <p className="text-xs text-muted-foreground mt-2">
              Status: {nextPayout.status === 'pending' ? 'Ausstehend' : nextPayout.status}
            </p>
          </div>
        )}

        {upcomingPayouts.length > 1 && (
          <div className="space-y-2">
            <p className="text-sm font-medium text-muted-foreground">Weitere Auszahlungen</p>
            {upcomingPayouts.slice(1, 4).map((payout) => (
              <div
                key={payout.id}
                className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
              >
                <div className="flex items-center gap-3">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">
                    {new Date(payout.arrival_date).toLocaleDateString('de-DE', {
                      day: 'numeric',
                      month: 'short',
                    })}
                  </span>
                </div>
                <span className="font-semibold">
                  {formatCurrency(payout.amount / 100, payout.currency.toUpperCase())}
                </span>
              </div>
            ))}
            {upcomingPayouts.length > 4 && (
              <p className="text-xs text-muted-foreground text-center pt-2">
                +{upcomingPayouts.length - 4} weitere Auszahlungen
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ============================================================================
// Statement Row - Desktop + Mobile Responsive
// ============================================================================

function StatementRow({ 
  statement, 
  onDownload,
  isDownloading,
}: { 
  statement: StatementSummary; 
  onDownload: () => void;
  isDownloading: boolean;
}) {
  return (
    <>
      {/* Desktop: Tabelle */}
      <div className="hidden md:grid grid-cols-6 gap-4 items-center p-4 hover:bg-muted/50 transition-colors border-b border-border last:border-0">
        <div className="font-medium">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <Calendar className="h-4 w-4 text-primary" />
            </div>
            {statement.period_display}
          </div>
        </div>
        <div className="text-right font-mono">
          {formatCurrency(statement.gross_revenue)}
        </div>
        <div className="text-right font-mono text-red-500">
          -{formatCurrency(statement.platform_fee_total)}
        </div>
        <div className="text-right font-mono text-green-500 font-semibold">
          {formatCurrency(statement.net_payout)}
        </div>
        <div className="text-center">
          {statement.transaction_count}
        </div>
        <div className="text-right">
          <Button
            variant="outline"
            size="sm"
            onClick={onDownload}
            disabled={isDownloading}
            className="gap-2"
          >
            {isDownloading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            PDF
          </Button>
        </div>
      </div>

      {/* Mobile: Card-Layout */}
      <div className="md:hidden p-4 border-b border-border space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <Calendar className="h-4 w-4 text-primary" />
            </div>
            <span className="font-medium">{statement.period_display}</span>
          </div>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={onDownload}
            disabled={isDownloading}
          >
            {isDownloading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
          </Button>
        </div>
        
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-muted-foreground text-xs">Brutto</p>
            <p className="font-mono font-medium">{formatCurrency(statement.gross_revenue)}</p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Gebühren</p>
            <p className="font-mono text-red-500">-{formatCurrency(statement.platform_fee_total)}</p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Netto</p>
            <p className="font-mono font-semibold text-green-500">{formatCurrency(statement.net_payout)}</p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Transaktionen</p>
            <p className="font-mono">{statement.transaction_count}</p>
          </div>
        </div>
      </div>
    </>
  );
}

// ============================================================================
// Empty State
// ============================================================================

function EmptyState() {
  return (
    <Card className="mojo-glass-card">
      <CardContent className="p-12 text-center">
        <div className="inline-flex p-4 rounded-full bg-primary/10 mb-6">
          <Receipt className="h-10 w-10 text-primary" />
        </div>
        <h3 className="text-2xl font-semibold mb-3">
          Noch keine Abrechnungen
        </h3>
        <p className="text-muted-foreground mb-8 max-w-md mx-auto">
          Sobald du Zahlungen empfängst, werden hier deine monatlichen Abrechnungen angezeigt.
          Alles übersichtlich und GoBD-konform.
        </p>
      </CardContent>
    </Card>
  );
}

// ============================================================================
// Loading State
// ============================================================================

function LoadingState() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-48 w-full" />
      <Skeleton className="h-96 w-full" />
    </div>
  );
}

// ============================================================================
// Export Actions Card - ZIP & CSV Export
// ============================================================================

function ExportActionsCard({ 
  statements,
  onZipExport,
  onCsvExport,
  zipLoading,
  csvLoading,
}: { 
  statements: StatementSummary[];
  onZipExport: () => void;
  onCsvExport: () => void;
  zipLoading: boolean;
  csvLoading: boolean;
}) {
  if (statements.length === 0) return null;

  return (
    <Card className="mojo-glass-card">
      <CardContent className="p-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <FileText className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h3 className="font-medium">Steuerberater-Export</h3>
              <p className="text-sm text-muted-foreground">
                Alle Abrechnungen auf einmal herunterladen
              </p>
            </div>
          </div>
          <div className="flex gap-2 w-full sm:w-auto">
            <Button
              variant="outline"
              size="sm"
              onClick={onCsvExport}
              disabled={csvLoading}
              className="flex-1 sm:flex-initial gap-2"
            >
              {csvLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileSpreadsheet className="h-4 w-4" />
              )}
              CSV
            </Button>
            <Button
              variant="default"
              size="sm"
              onClick={onZipExport}
              disabled={zipLoading}
              className="flex-1 sm:flex-initial gap-2"
            >
              {zipLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FolderArchive className="h-4 w-4" />
              )}
              Alle PDFs (ZIP)
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export default function StatementsPage() {
  const { activeTenant } = useTenant();
  const router = useRouter();

  // Download states
  const [downloadingPeriod, setDownloadingPeriod] = useState<string | null>(null);
  const [zipLoading, setZipLoading] = useState(false);
  const [csvLoading, setCsvLoading] = useState(false);

  // React Query Hooks - Caching, Deduplication, alles automatisch
  const { data: statements = [], isLoading: statementsLoading } = useStatements();
  const { data: currentMonth, isLoading: currentMonthLoading } = useCurrentMonth();
  const { data: balanceData, isLoading: balanceLoading } = useBalance();
  const { data: onboardingStatus } = useOnboardingStatus();

  const loading = statementsLoading || currentMonthLoading;

  // Handle onboarding click
  const handleOnboardClick = () => {
    if (activeTenant?.id) {
      router.push(`/settings/payment-providers`);
    }
  };

  // Download PDF with Loading State & Toast
  const handleDownloadPdf = async (period: string) => {
    setDownloadingPeriod(period);
    
    try {
      const [year, month] = period.split('-');
      const response = await api.getBlob(`statements/${year}/${month}/pdf`);
      
      // Create download link
      const url = window.URL.createObjectURL(response);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Monatsabrechnung_${period}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast.success('PDF heruntergeladen', `Abrechnung ${period} wurde gespeichert.`);
    } catch (error) {
      console.error('Error downloading PDF:', error);
      toast.error('Download fehlgeschlagen', 'Bitte versuche es erneut.');
    } finally {
      setDownloadingPeriod(null);
    }
  };

  // Bulk ZIP Export
  const handleZipExport = async () => {
    if (statements.length === 0) {
      toast.error('Keine Abrechnungen', 'Es sind noch keine Abrechnungen verfügbar.');
      return;
    }

    setZipLoading(true);
    
    try {
      const response = await api.getBlob('statements/export/zip');
      
      const url = window.URL.createObjectURL(response);
      const a = document.createElement('a');
      a.href = url;
      a.download = `MOJO_Abrechnungen_${new Date().getFullYear()}.zip`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast.success('ZIP heruntergeladen', `Alle ${statements.length} Abrechnungen wurden als ZIP gespeichert.`);
    } catch (error) {
      console.error('Error downloading ZIP:', error);
      toast.error('Export fehlgeschlagen', 'Bitte versuche es erneut.');
    } finally {
      setZipLoading(false);
    }
  };

  // CSV Export
  const handleCsvExport = async () => {
    if (statements.length === 0) {
      toast.error('Keine Abrechnungen', 'Es sind noch keine Abrechnungen verfügbar.');
      return;
    }

    setCsvLoading(true);
    
    try {
      const response = await api.getBlob('statements/export/csv');
      
      const url = window.URL.createObjectURL(response);
      const a = document.createElement('a');
      a.href = url;
      a.download = `MOJO_Abrechnungen_${new Date().getFullYear()}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast.success('CSV heruntergeladen', `${statements.length} Abrechnungen wurden als CSV exportiert.`);
    } catch (error) {
      console.error('Error downloading CSV:', error);
      toast.error('Export fehlgeschlagen', 'Bitte versuche es erneut.');
    } finally {
      setCsvLoading(false);
    }
  };

  // Calculate totals (memoized to avoid recalculation on every render)
  const totals = useMemo(
    () =>
      statements.reduce(
        (acc, s) => ({
          gross: acc.gross + s.gross_revenue,
          fees: acc.fees + s.platform_fee_total,
          net: acc.net + s.net_payout,
          count: acc.count + s.transaction_count,
        }),
        { gross: 0, fees: 0, net: 0, count: 0 }
      ),
    [statements]
  );

  if (loading) {
    return (
      <div className="flex flex-col space-y-6">
        <div className="flex flex-col space-y-2">
          <h1 className="text-4xl font-bold mojo-text-gradient">Abrechnungen</h1>
          <p className="text-muted-foreground">
            Deine monatlichen Abrechnungen im Überblick – GoBD-konform und übersichtlich
          </p>
        </div>
        <LoadingState />
      </div>
    );
  }

  return (
    <div className="flex flex-col space-y-6">
      {/* Header */}
      <div className="flex flex-col space-y-2">
        <h1 className="text-4xl font-bold mojo-text-gradient">Abrechnungen</h1>
        <p className="text-muted-foreground">
          Deine monatlichen Abrechnungen im Überblick – GoBD-konform und übersichtlich
        </p>
      </div>

      {/* YTD Summary */}
      <YearToDateCard statements={statements} />

      {/* Current Month */}
      <div className="space-y-6">
        <CurrentMonthCard data={currentMonth ?? null} />
        <StripePayoutsCard 
          balanceData={balanceData ?? null}
          onboardingStatus={onboardingStatus ?? null}
          loading={balanceLoading}
          onOnboardClick={handleOnboardClick}
        />
      </div>

      {/* Export Actions */}
      <ExportActionsCard 
        statements={statements}
        onZipExport={handleZipExport}
        onCsvExport={handleCsvExport}
        zipLoading={zipLoading}
        csvLoading={csvLoading}
      />

      {/* Statements Table */}
      {statements.length > 0 ? (
        <Card className="mojo-glass-card">
          <CardHeader>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5 text-primary" />
                  Vergangene Monate
                </CardTitle>
                <CardDescription>
                  Übersicht aller abgeschlossenen Abrechnungsperioden
                </CardDescription>
              </div>
              <div className="text-right">
                <p className="text-sm text-muted-foreground">Gesamt (alle Monate)</p>
                <p className="text-lg font-bold text-green-500">{formatCurrency(totals.net)}</p>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {/* Table Header - Desktop only */}
            <div className="hidden md:grid grid-cols-6 gap-4 items-center p-4 border-b border-border bg-muted/30 rounded-t-lg font-medium text-sm text-muted-foreground">
              <div>Monat</div>
              <div className="text-right">Brutto</div>
              <div className="text-right">Gebühren</div>
              <div className="text-right">Auszahlung</div>
              <div className="text-center">Transaktionen</div>
              <div className="text-right">Download</div>
            </div>
            {/* Table Body */}
            <div className="divide-y divide-border md:divide-y-0">
              {statements.map((statement) => (
                <StatementRow
                  key={statement.period}
                  statement={statement}
                  onDownload={() => handleDownloadPdf(statement.period)}
                  isDownloading={downloadingPeriod === statement.period}
                />
              ))}
            </div>

            {/* Totals Row - Desktop */}
            <div className="hidden md:flex mt-4 p-4 rounded-lg bg-muted/50 items-center justify-between">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-green-500" />
                <span className="font-medium">Gesamt</span>
              </div>
              <div className="flex items-center gap-8 text-sm">
                <div>
                  <span className="text-muted-foreground">Brutto:</span>{' '}
                  <span className="font-mono font-medium">{formatCurrency(totals.gross)}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Gebühren:</span>{' '}
                  <span className="font-mono text-red-500">-{formatCurrency(totals.fees)}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Netto:</span>{' '}
                  <span className="font-mono font-bold text-green-500">{formatCurrency(totals.net)}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Transaktionen:</span>{' '}
                  <span className="font-mono font-medium">{totals.count}</span>
                </div>
              </div>
            </div>

            {/* Totals Row - Mobile */}
            <div className="md:hidden mt-4 p-4 rounded-lg bg-muted/50 space-y-2">
              <div className="flex items-center gap-2 mb-3">
                <TrendingUp className="h-5 w-5 text-green-500" />
                <span className="font-medium">Gesamt</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div>
                  <span className="text-muted-foreground">Brutto:</span>{' '}
                  <span className="font-mono font-medium">{formatCurrency(totals.gross)}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Gebühren:</span>{' '}
                  <span className="font-mono text-red-500">-{formatCurrency(totals.fees)}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Netto:</span>{' '}
                  <span className="font-mono font-bold text-green-500">{formatCurrency(totals.net)}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Transaktionen:</span>{' '}
                  <span className="font-mono font-medium">{totals.count}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : (
        <EmptyState />
      )}

      {/* Info Card */}
      <Card className="mojo-glass-card bg-gradient-to-r from-primary/5 to-transparent border-primary/20">
        <CardContent className="p-6">
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-xl bg-primary/10">
              <Receipt className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h3 className="font-semibold">So funktioniert deine Abrechnung</h3>
              <div className="mt-2 space-y-2 text-sm text-muted-foreground">
                <p>
                  <strong>1. Kunde zahlt:</strong> Dein Kunde bezahlt z.B. 100€ per Kreditkarte.
                </p>
                <p>
                  <strong>2. Gebühr wird abgezogen:</strong> Wir ziehen 3,9% + 0,50€ ab = 4,40€
                </p>
                <p>
                  <strong>3. Du erhältst:</strong> 95,60€ werden auf dein Konto überwiesen.
                </p>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                Die Gebühr ist all-inclusive. Egal ob Kreditkarte, SEPA, Apple Pay oder Google Pay – 
                es gibt keine versteckten Kosten.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
