'use client';

/**
 * Stats Page - Optimiert für Gesundheitsprofis
 * "Dein Überblick" - Alle Einnahmen auf einen Blick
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui';
import { useAuth } from '@/contexts/AppContext';
import { useTenant } from '@/contexts/TenantContext';
import { usePaymentStats, useAllTimeStats, useLast3MonthsStats, type TimeRange, type PaymentStats } from '@/hooks/useStatsData';
import {
  TrendingUp,
  TrendingDown,
  Euro,
  CheckCircle,
  Stethoscope,
  Clock,
  Download,
  FileText,
  Sparkles,
  Plus,
  CalendarDays,
  Store,
  Smartphone,
  CreditCard,
  Target,
  Lightbulb,
} from 'lucide-react';
import { exportStats } from '@/lib/export';
import { formatCurrency } from '@/lib/utils';
import {
  RevenueTimelineChart,
  ChannelBreakdownChart,
  WeekdayHeatmap,
  InvoiceFunnelChart,
} from '@/components/charts';

// Types for Stats API response
interface StatusDataPoint {
  status: string;
  count: number;
}

// PaymentStats wird jetzt aus '@/hooks/useStatsData' importiert

// Comparison data calculated from stats
interface MonthComparisonData {
  current_revenue: number;
  current_count: number;
  days_remaining: number;
  days_in_month: number;
  current_day: number;
  comparison?: {
    avg_revenue: number;
    avg_count: number;
    revenue_percentage: number;
    count_percentage: number;
  };
}

// Time range options - Einfache, verständliche Labels
// TimeRange wird jetzt aus '@/hooks/useStatsData' importiert

const TIME_RANGES = [
  { value: '7d', label: 'Diese Woche' },
  { value: '30d', label: 'Dieser Monat' },
  { value: '90d', label: 'Dieses Quartal' },
  { value: '12m', label: 'Dieses Jahr' },
  { value: 'all', label: 'Alles' },
];

// Zahlungswege - Freundliche Labels für Gesundheitsprofis
const CHANNELS = [
  { value: 'all', label: 'Alle Zahlungswege', icon: CreditCard },
  { value: 'woocommerce', label: 'Online-Shop', icon: Store },
  { value: 'pos', label: 'Vor Ort (Terminal)', icon: CreditCard },
  { value: 'mobile', label: 'Handy-Zahlung', icon: Smartphone },
];

// KPI Card Component - Optimiert für Gesundheitsprofis
interface KPICardProps {
  title: string;
  subtitle?: string;
  value: string;
  change?: number;
  icon: React.ReactNode;
  sparklineData?: number[];
  accentColor?: string;
}

function KPICard({ title, subtitle, value, change, icon, sparklineData, accentColor }: KPICardProps) {
  const isPositive = change !== undefined && change >= 0;

  return (
    <Card className="mojo-glass-card overflow-hidden">
      <CardContent className="p-6">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <p className="text-sm text-muted-foreground mb-0.5">{title}</p>
            {subtitle && <p className="text-xs text-muted-foreground/70 mb-2">{subtitle}</p>}
            <h3 className="text-2xl font-bold mojo-text-gradient-primary">{value}</h3>
            {change !== undefined && (
              <div className={`flex items-center mt-2 text-sm ${isPositive ? 'text-emerald-500' : 'text-red-500'}`}>
                {isPositive ? <TrendingUp className="h-4 w-4 mr-1" /> : <TrendingDown className="h-4 w-4 mr-1" />}
                <span>{isPositive ? '+' : ''}{change.toFixed(1)}% zum Vormonat</span>
              </div>
            )}
          </div>
          <div className={`text-3xl ${accentColor || 'opacity-70'}`}>{icon}</div>
        </div>
        {/* Sparkline removed - TrendSparkline component not available */}
      </CardContent>
    </Card>
  );
}

// Steuerberater Export Card
interface ExportCardProps {
  stats?: PaymentStats;
  timeRange: TimeRange;
  tenantName?: string;
}

function ExportCard({ stats, timeRange, tenantName }: ExportCardProps) {
  const [isExporting, setIsExporting] = useState(false);
  const [exportFormat, setExportFormat] = useState<'csv' | 'pdf'>('csv');

  const handleExport = async (format: 'csv' | 'pdf') => {
    if (!stats) return;
    
    setIsExporting(true);
    setExportFormat(format);
    try {
      // Zeitraum-Label für Export
      const periodLabel = TIME_RANGES.find(r => r.value === timeRange)?.label || timeRange;
      
      await exportStats(
        {
          summary: {
            total_revenue: stats.summary.total_revenue,
            total_count: stats.summary.total_count,
            avg_amount: stats.summary.avg_amount,
          },
          timeline: stats.timeline,
          by_channel: stats.by_channel,
        },
        {
          format,
          period: periodLabel,
          tenantName,
        }
      );
    } catch (error) {
      console.error('Export fehlgeschlagen:', error);
    } finally {
      setIsExporting(false);
    }
  };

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
                Bericht als CSV oder PDF exportieren. GoBD-konform.
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button 
              variant="outline"
              onClick={() => handleExport('csv')} 
              className="shrink-0"
              disabled={!stats || isExporting}
            >
              {isExporting && exportFormat === 'csv' ? (
                <>
                  <div className="h-4 w-4 mr-2 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  CSV...
                </>
              ) : (
                <>
                  <Download className="h-4 w-4 mr-2" />
                  CSV
                </>
              )}
            </Button>
            <Button 
              onClick={() => handleExport('pdf')} 
              className="shrink-0"
              disabled={!stats || isExporting}
            >
              {isExporting && exportFormat === 'pdf' ? (
                <>
                  <div className="h-4 w-4 mr-2 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  PDF...
                </>
              ) : (
                <>
                  <FileText className="h-4 w-4 mr-2" />
                  PDF
                </>
              )}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// Empty State - MOJO Voice
function EmptyState() {
  return (
    <Card className="mojo-glass-card">
      <CardContent className="p-12 text-center">
        <div className="inline-flex p-4 rounded-full bg-primary/10 mb-6">
          <Sparkles className="h-10 w-10 text-primary" />
        </div>
        <h3 className="text-2xl font-semibold mb-3">
          Noch keine Zahlungen – aber das ändert sich gleich!
        </h3>
        <p className="text-muted-foreground mb-8 max-w-md mx-auto">
          Sobald du deine erste Zahlung annimmst, siehst du hier deinen Überblick.
          Keine Tabellen, kein Chaos – alles auf einen Blick.
        </p>
        <Button size="lg">
          <Plus className="h-5 w-5 mr-2" />
          Erste Zahlung annehmen
        </Button>
      </CardContent>
    </Card>
  );
}

// Loading State
function LoadingState() {
  return (
    <Card className="mojo-glass-card">
      <CardContent className="p-12 text-center">
        <div className="inline-block">
          <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
        <p className="mt-6 text-muted-foreground">Lade deinen Überblick...</p>
      </CardContent>
    </Card>
  );
}

// Achievement Badge - Motivierender Hinweis mit Gesamtzahlen
interface AchievementBadgeProps {
  totalRevenue: number;
  totalCount: number;
  timeSavedHours: number;
}

function AchievementBadge({ totalRevenue, totalCount, timeSavedHours }: AchievementBadgeProps) {
  return (
    <Card className="mojo-glass-card bg-gradient-to-r from-emerald-500/10 via-primary/5 to-transparent border-emerald-500/20">
      <CardContent className="p-6">
        <div className="flex items-center gap-4">
          <div className="p-3 rounded-xl bg-emerald-500/20">
            <TrendingUp className="h-6 w-6 text-emerald-500" />
          </div>
          <div>
            <h3 className="font-semibold text-emerald-600 dark:text-emerald-400">
              Gut gemacht! 🎉
            </h3>
            <p className="text-sm text-muted-foreground">
              Du hast bereits <strong className="text-foreground">{formatCurrency(totalRevenue)}</strong> Umsatz mit <strong className="text-foreground">{totalCount} Buchungen</strong> gemacht 
              und dabei ungefähr <strong className="text-foreground">{timeSavedHours} Stunden</strong> Buchhaltungszeit gespart.
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// Booking Funnel - Verwendet InvoiceFunnelChart mit gemappten Daten
function BookingFunnel({ stats }: { stats?: StatusDataPoint[] }) {
  // Map backend statuses to funnel stages
  const funnelData = useMemo(() => {
    if (!stats || stats.length === 0) return { funnel: [], total: 0 };
    
    const getStageCount = (stages: string[]): number => {
      return stats
        .filter(s => stages.includes(s.status.toLowerCase()))
        .reduce((sum, s) => sum + s.count, 0);
    };

    const draftCount = getStageCount(['draft', 'pending_payment']);
    const openCount = getStageCount(['processing', 'on-hold', 'pending']);
    const completedCount = getStageCount(['completed', 'delivered', 'paid', 'succeeded']);
    
    const total = draftCount + openCount + completedCount;

    const funnel = [
      { 
        stage: 'Draft', 
        count: draftCount,
        percentage: total > 0 ? Math.round((draftCount / total) * 100) : 0,
      },
      { 
        stage: 'Issued', 
        count: openCount,
        percentage: total > 0 ? Math.round((openCount / total) * 100) : 0,
      },
      { 
        stage: 'Paid', 
        count: completedCount,
        percentage: total > 0 ? Math.round((completedCount / total) * 100) : 0,
      },
    ];

    return { funnel, total };
  }, [stats]);

  if (!stats || stats.length === 0 || funnelData.total === 0) {
    return null;
  }

  return (
    <Card className="mojo-glass-card">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-purple-500" />
          Einnahmen-Funnel
        </CardTitle>
        <CardDescription>
          Dein Buchungsfluss: Entwurf → Offen → Abgeschlossen
        </CardDescription>
      </CardHeader>
      <CardContent>
        <InvoiceFunnelChart data={funnelData.funnel} total={funnelData.total} />
      </CardContent>
    </Card>
  );
}

// Month Comparison Card with Tips - Kompakt mit Ausklapp-Funktion
function MonthComparisonCard({ data, timeRange }: { data: MonthComparisonData | null; timeRange: TimeRange }) {
  const [expanded, setExpanded] = useState(false);
  
  // Only show for current month (30d)
  if (!data || !data.comparison || timeRange !== '30d') {
    return null;
  }

  const { comparison, days_remaining, days_in_month, current_day } = data;
  const currentDay = current_day;
  const progressPercent = (currentDay / days_in_month) * 100;
  const revenueDiff = comparison.revenue_percentage;

  // Determine status
  let status: 'excellent' | 'good' | 'neutral' | 'needs_attention';
  let statusColor: string;
  let statusText: string;
  let tips: string[];

  if (revenueDiff >= 20) {
    status = 'excellent';
    statusColor = 'text-emerald-500';
    statusText = 'Hervorragend';
    tips = [
      'Du liegst deutlich über dem Durchschnitt – großartig!',
      'Nutze diesen Schwung für Marketing und Kundenakquise.',
      'Erwäge, dein Angebot zu erweitern oder Preise anzupassen.',
    ];
  } else if (revenueDiff >= 5) {
    status = 'good';
    statusColor = 'text-green-500';
    statusText = 'Gut';
    tips = [
      'Du bist auf einem guten Weg und übertriffst den Durchschnitt.',
      'Halte den Schwung und fokussiere dich auf deine besten Angebote.',
      'Erwäge, erfolgreiche Marketing-Kanäle zu verstärken.',
    ];
  } else if (revenueDiff >= -10) {
    status = 'neutral';
    statusColor = 'text-yellow-500';
    statusText = 'Im Plan';
    tips = [
      'Du bist nah am Durchschnitt – stabiler Monat.',
      'Nutze die verbleibenden Tage für zusätzliche Umsätze.',
      'Prüfe deine Marketing-Aktivitäten und optimiere sie.',
    ];
  } else {
    status = 'needs_attention';
    statusColor = 'text-orange-500';
    statusText = 'Aufholbedarf';
    tips = [
      'Du liegst unter dem Durchschnitt – aber es gibt noch Zeit!',
      'Fokussiere dich auf deine Top-Angebote und Kunden.',
      'Erwäge kurzfristige Marketing-Aktionen oder Angebote.',
      'Nutze die verbleibenden Tage gezielt für Akquise.',
    ];
  }

  const projectedRevenue = progressPercent > 0 ? data.current_revenue / (progressPercent / 100) : 0;
  const projectedCount = progressPercent > 0 ? data.current_count / (progressPercent / 100) : 0;

  return (
    <Card className="mojo-glass-card border-primary/20">
      <CardContent className="p-4">
        {/* Kompakte Hauptansicht */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <Target className="h-5 w-5 text-primary" />
            <div>
              <span className="font-semibold">Monatsentwicklung</span>
              <span className="text-muted-foreground text-sm ml-2">
                Tag {currentDay}/{days_in_month}
              </span>
            </div>
          </div>
          
          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold">{formatCurrency(data.current_revenue)}</span>
              <span className={`text-sm font-medium ${revenueDiff >= 0 ? 'text-emerald-500' : 'text-orange-500'}`}>
                {revenueDiff >= 0 ? '+' : ''}{revenueDiff.toFixed(1)}%
              </span>
            </div>
            <Badge variant="outline" className={`${statusColor} border-current`}>
              {statusText}
            </Badge>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setExpanded(!expanded)}
              className="text-muted-foreground"
            >
              {expanded ? 'Weniger' : 'Mehr Details'}
            </Button>
          </div>
        </div>

        {/* Fortschrittsbalken - immer sichtbar */}
        <div className="mt-3">
          <div className="h-2 bg-muted rounded-full overflow-hidden">
            <div 
              className="h-full bg-primary rounded-full transition-all"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            {days_remaining} Tage noch übrig
          </p>
        </div>

        {/* Erweiterte Details - Vollständige Projektion wie vorher */}
        {expanded && (
          <div className="mt-4 pt-4 border-t border-border space-y-6">
            {/* Aktuelle Werte vs. Durchschnitt */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-muted-foreground mb-2">Umsatz (aktuell)</p>
                <div className="flex items-baseline gap-2">
                  <span className="text-lg font-semibold">
                    {formatCurrency(data.current_revenue)}
                  </span>
                  <span className={`text-sm ${revenueDiff >= 0 ? 'text-emerald-500' : 'text-orange-500'}`}>
                    ({revenueDiff >= 0 ? '+' : ''}{revenueDiff.toFixed(1)}%)
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Ø der letzten 3 Monate: {formatCurrency(comparison.avg_revenue)}
                </p>
              </div>

              <div>
                <p className="text-xs text-muted-foreground mb-2">Buchungen (aktuell)</p>
                <div className="flex items-baseline gap-2">
                  <span className="text-lg font-semibold">
                    {data.current_count}
                  </span>
                  <span className={`text-sm ${comparison.count_percentage >= 0 ? 'text-emerald-500' : 'text-orange-500'}`}>
                    ({comparison.count_percentage >= 0 ? '+' : ''}{comparison.count_percentage.toFixed(1)}%)
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Ø der letzten 3 Monate: {Math.round(comparison.avg_count)}
                </p>
              </div>
            </div>

            {/* Projektion für Monatsende */}
            {progressPercent < 100 && (
              <div className="pt-4 border-t border-border">
                <p className="text-xs text-muted-foreground mb-3 font-medium">
                  📈 Projektion für Monatsende (wenn du das Tempo beibehältst)
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-3 rounded-lg bg-primary/5 border border-primary/10">
                    <p className="text-xs text-muted-foreground mb-1">Umsatz</p>
                    <p className="text-base font-semibold text-primary">
                      {formatCurrency(projectedRevenue)}
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-primary/5 border border-primary/10">
                    <p className="text-xs text-muted-foreground mb-1">Buchungen</p>
                    <p className="text-base font-semibold text-primary">
                      {Math.round(projectedCount)}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Tipps Section */}
            <div className={`p-4 rounded-lg border ${
              status === 'excellent' ? 'bg-emerald-500/10 border-emerald-500/20' :
              status === 'good' ? 'bg-green-500/10 border-green-500/20' :
              status === 'neutral' ? 'bg-yellow-500/10 border-yellow-500/20' :
              'bg-orange-500/10 border-orange-500/20'
            }`}>
              <div className="flex items-start gap-3">
                <Lightbulb className={`h-5 w-5 mt-0.5 flex-shrink-0 ${statusColor}`} />
                <div className="flex-1">
                  <h4 className="font-semibold mb-2">Tipps für dich</h4>
                  <ul className="space-y-1.5 text-sm">
                    {tips.map((tip, index) => (
                      <li key={index} className="flex items-start gap-2">
                        <span className="text-muted-foreground mt-1">•</span>
                        <span className="text-muted-foreground">{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function StatsPage() {
  const { isPlatformView, activeTenant } = useTenant();
  const [timeRange, setTimeRange] = useState<TimeRange>('30d');
  const [selectedChannel, setSelectedChannel] = useState<string>('all');

  // React Query Hooks - Caching, Deduplication, alles automatisch
  const { data: stats, isLoading: statsLoading } = usePaymentStats(timeRange, selectedChannel);
  const { data: allTimeStats, isLoading: allTimeLoading } = useAllTimeStats();
  const { data: last3MonthsStats = [] } = useLast3MonthsStats(selectedChannel, timeRange === '30d');

  const loading = statsLoading || allTimeLoading;

  // Sparkline data from timeline
  const sparklineData = useMemo(() => {
    if (!stats?.timeline) return [];
    return stats.timeline.map((point) => point.revenue);
  }, [stats?.timeline]);

  // Calculate "time saved" - Buchhaltungszeit-Ersparnis
  const timeSavedHours = useMemo(() => {
    if (!stats?.summary.total_count) return 0;
    // 10 Minuten pro manueller Transaktion gespart
    const minutesSaved = stats.summary.total_count * 10;
    return Math.round(minutesSaved / 60 * 10) / 10; // Eine Dezimalstelle
  }, [stats?.summary.total_count]);

  // Calculate total time saved (all-time)
  const allTimeSavedHours = useMemo(() => {
    if (!allTimeStats?.summary.total_count) return 0;
    const minutesSaved = allTimeStats.summary.total_count * 10;
    return Math.round(minutesSaved / 60 * 10) / 10;
  }, [allTimeStats?.summary.total_count]);

  // Calculate month comparison data from stats
  const monthComparisonData = useMemo((): MonthComparisonData | null => {
    if (!stats || timeRange !== '30d' || last3MonthsStats.length === 0) {
      return null;
    }

    const now = new Date();
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const currentDay = now.getDate();
    const daysRemaining = daysInMonth - currentDay;

    // Calculate average of last 3 months - Edge case: Handle empty array
    const validMonths = last3MonthsStats.filter(s => s && s.summary);
    if (validMonths.length === 0) {
      return null;
    }
    
    const avgRevenue = validMonths.reduce((sum, s) => sum + (s.summary.total_revenue || 0), 0) / validMonths.length;
    const avgCount = validMonths.reduce((sum, s) => sum + (s.summary.total_count || 0), 0) / validMonths.length;

    // Calculate percentages - Edge case: Prevent division by zero and NaN
    const revenuePercentage = avgRevenue > 0 
      ? ((stats.summary.total_revenue - avgRevenue) / avgRevenue) * 100 
      : (stats.summary.total_revenue > 0 ? 100 : 0);
    const countPercentage = avgCount > 0 
      ? ((stats.summary.total_count - avgCount) / avgCount) * 100 
      : (stats.summary.total_count > 0 ? 100 : 0);
    
    // Ensure valid numbers (no NaN or Infinity)
    const safeRevenuePercentage = isFinite(revenuePercentage) ? revenuePercentage : 0;
    const safeCountPercentage = isFinite(countPercentage) ? countPercentage : 0;

    return {
      current_revenue: stats.summary.total_revenue || 0,
      current_count: stats.summary.total_count || 0,
      days_remaining: Math.max(0, daysRemaining),
      days_in_month: daysInMonth,
      current_day: currentDay,
      comparison: {
        avg_revenue: Math.max(0, avgRevenue),
        avg_count: Math.max(0, avgCount),
        revenue_percentage: safeRevenuePercentage,
        count_percentage: safeCountPercentage,
      },
    };
  }, [stats, timeRange, last3MonthsStats]);

  return (
    <div className="flex flex-col space-y-6">
      {/* Header - Warm und einladend */}
      <div className="flex items-center justify-between">
        <div className="flex flex-col space-y-2">
          <h1 className="text-4xl font-bold mojo-text-gradient">Deine Einnahmen</h1>
          <p className="text-muted-foreground">
            Alles auf einen Blick – damit du dich auf deine Patienten konzentrieren kannst.
          </p>
        </div>
        {!isPlatformView && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => { /* Tour temporarily disabled */ }}
            className="border-primary/50 text-primary hover:bg-primary/10 hover:border-primary transition-all duration-200"
          >
            <span className="mr-2">🎯</span>
            Tour starten
          </Button>
        )}
      </div>

      {/* Achievement Badge - Unter dem Titel */}
      {allTimeStats && allTimeStats.summary.total_count > 0 && (
        <AchievementBadge
          totalRevenue={allTimeStats.summary.total_revenue}
          totalCount={allTimeStats.summary.total_count}
          timeSavedHours={allTimeSavedHours}
        />
      )}

      {/* Steuerberater Export - Prominent */}
      <ExportCard 
        stats={stats} 
        timeRange={timeRange} 
        tenantName={activeTenant?.name ?? undefined}
      />

      {/* Month Comparison */}
      <MonthComparisonCard data={monthComparisonData} timeRange={timeRange} />

      {/* Filter - Einfach und verständlich */}
      <Card data-tour="stats-filters" className="mojo-glass-card">
        <CardContent className="p-6">
          <div className="flex items-center gap-4 flex-wrap">

            {/* Time Range Filter */}
            <div className="flex flex-col gap-1.5">
              <label className="text-sm text-muted-foreground flex items-center gap-2">
                <CalendarDays className="h-4 w-4" />
                Zeitraum
              </label>
              <Select value={timeRange} onValueChange={(v) => setTimeRange(v as TimeRange)}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIME_RANGES.map((range) => (
                    <SelectItem key={range.value} value={range.value}>
                      {range.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Channel Filter */}
            <div className="flex flex-col gap-1.5">
              <label className="text-sm text-muted-foreground flex items-center gap-2">
                <CreditCard className="h-4 w-4" />
                Zahlungsweg
              </label>
              <Select value={selectedChannel} onValueChange={setSelectedChannel}>
                <SelectTrigger className="w-[200px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CHANNELS.map((channel) => (
                    <SelectItem key={channel.value} value={channel.value}>
                      <span className="flex items-center gap-2">
                        <channel.icon className="h-4 w-4" />
                        {channel.label}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <LoadingState />
      ) : stats && stats.summary.total_count > 0 ? (
        <>
          {/* KPI Cards - Relevante Metriken für Gesundheitsprofis */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <KPICard
              title="Dein Umsatz"
              subtitle="In diesem Zeitraum"
              value={formatCurrency(stats.summary.total_revenue)}
              change={stats.comparison?.change_percentage}
              icon={<Euro className="h-8 w-8" />}
              sparklineData={sparklineData}
              accentColor="text-emerald-500"
            />
            <KPICard
              title="Zahlungen erhalten"
              subtitle="Erfolgreich abgeschlossen"
              value={stats.summary.total_count.toString()}
              icon={<CheckCircle className="h-8 w-8" />}
              accentColor="text-blue-500"
            />
            <KPICard
              title="Pro Buchung"
              subtitle="Durchschnittlicher Betrag"
              value={formatCurrency(stats.summary.avg_amount)}
              icon={<Stethoscope className="h-8 w-8" />}
              accentColor="text-violet-500"
            />
            <KPICard
              title="Zeit gespart"
              subtitle="Durch Automatisierung"
              value={`~${timeSavedHours}h`}
              icon={<Clock className="h-8 w-8" />}
              accentColor="text-amber-500"
            />
          </div>

          {/* Einnahmen im Zeitverlauf */}
          <Card className="mojo-glass-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-emerald-500" />
                Deine Einnahmen im Zeitverlauf
              </CardTitle>
              <CardDescription>
                So hat sich dein Umsatz entwickelt
              </CardDescription>
            </CardHeader>
            <CardContent>
              <RevenueTimelineChart
                data={stats.timeline}
                previousData={stats.timeline_previous}
                timeRange={timeRange}
                comparison={stats.comparison}
              />
            </CardContent>
          </Card>

          {/* Charts Grid */}
          <div data-tour="stats-charts" className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Zahlungswege - Donut Chart */}
            <Card className="mojo-glass-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CreditCard className="h-5 w-5 text-violet-500" />
                  Woher kommen deine Einnahmen?
                </CardTitle>
                <CardDescription>Verteilung nach Zahlungsweg</CardDescription>
              </CardHeader>
              <CardContent>
                <ChannelBreakdownChart data={stats.by_channel.map(c => ({ name: c.name || c.channel || 'Unbekannt', revenue: c.revenue, count: c.count }))} />
              </CardContent>
            </Card>

            {/* Wochentag-Analyse - Heatmap */}
            <Card className="mojo-glass-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CalendarDays className="h-5 w-5 text-blue-500" />
                  Deine stärksten Tage
                </CardTitle>
                <CardDescription>An welchen Wochentagen hast du die meisten Einnahmen?</CardDescription>
              </CardHeader>
              <CardContent>
                <WeekdayHeatmap data={stats.by_weekday || []} />
              </CardContent>
            </Card>
          </div>

          {/* Buchungs-Funnel - Schöne Visualisierung */}
          <BookingFunnel stats={stats.by_status} />
        </>
      ) : (
        <EmptyState />
      )}
    </div>
  );
}
