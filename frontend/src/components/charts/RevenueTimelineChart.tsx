'use client';

/**
 * Revenue Timeline Chart
 * Professionelles Area-Chart für Einnahmen im Zeitverlauf
 * Mit Gradient, Animationen und Vergleich zur Vorperiode
 */

import { useMemo } from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { format, parseISO } from 'date-fns';
import { de } from 'date-fns/locale';
import { formatCurrency } from '@/lib/utils';

interface TimelineDataPoint {
  date: string;
  revenue: number;
  count: number;
}

interface RevenueTimelineChartProps {
  data: TimelineDataPoint[];
  previousData?: TimelineDataPoint[];
  timeRange: string;
  comparison?: {
    change_percentage: number;
  };
}

// Formatierung für Y-Achse - passt sich an Betragsgrößen an
const formatYAxis = (value: number) => {
  if (value >= 1000000) {
    return `${(value / 1000000).toFixed(1)}M €`;
  }
  if (value >= 10000) {
    return `${(value / 1000).toFixed(0)}k €`;
  }
  if (value >= 1000) {
    return `${(value / 1000).toFixed(1)}k €`;
  }
  return `${value.toFixed(0)} €`;
};

export function RevenueTimelineChart({ 
  data, 
  previousData, 
  timeRange,
  comparison 
}: RevenueTimelineChartProps) {
  // Transform data for chart
  const chartData = useMemo(() => {
    if (!data || data.length === 0) return [];
    
    return data.map((point, index) => {
      const formattedDate = format(
        parseISO(point.date), 
        timeRange === '12m' ? 'MMM yyyy' : 'dd. MMM', 
        { locale: de }
      );
      
      return {
        date: formattedDate,
        revenue: point.revenue,
        count: point.count,
        previous: previousData?.[index]?.revenue || null,
      };
    });
  }, [data, previousData, timeRange]);

  if (!chartData || chartData.length === 0) {
    return (
      <div className="flex items-center justify-center h-[400px] text-muted-foreground">
        <div className="text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-muted/50 flex items-center justify-center">
            <svg className="w-8 h-8 text-muted-foreground/50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
          </div>
          <p className="font-medium">Noch keine Daten für diesen Zeitraum</p>
          <p className="text-sm text-muted-foreground/70 mt-1">Sobald Zahlungen eingehen, siehst du hier deinen Verlauf</p>
        </div>
      </div>
    );
  }

interface TooltipPayloadItem {
  dataKey?: string;
  value?: number;
  payload?: {
    count?: number;
  };
}

interface TooltipProps {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
}

  const CustomTooltip = ({ active, payload, label }: TooltipProps) => {
    if (active && payload && payload.length) {
      const currentValue = payload.find((p) => p.dataKey === 'revenue');
      const previousValue = payload.find((p) => p.dataKey === 'previous');
      
      return (
        <div className="bg-background/95 backdrop-blur-sm border border-border/50 rounded-xl p-4 shadow-xl">
          <p className="font-semibold text-foreground mb-2">{label}</p>
          {currentValue && currentValue.value !== undefined && (
            <div className="flex items-center gap-2 mb-1">
              <div className="w-3 h-3 rounded-full bg-gradient-to-r from-emerald-400 to-teal-500" />
              <span className="text-sm text-muted-foreground">Aktuell:</span>
              <span className="font-bold text-emerald-500">{formatCurrency(currentValue.value)}</span>
            </div>
          )}
          {previousValue?.value && (
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-slate-400/50" />
              <span className="text-sm text-muted-foreground">Vorperiode:</span>
              <span className="font-medium text-slate-400">{formatCurrency(previousValue.value)}</span>
            </div>
          )}
          {currentValue && (
            <div className="mt-2 pt-2 border-t border-border/50">
              <span className="text-xs text-muted-foreground">
                {payload[0]?.payload?.count || 0} Transaktionen
              </span>
            </div>
          )}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="w-full">
      <ResponsiveContainer width="100%" height={400}>
        <AreaChart
          data={chartData}
          margin={{ top: 20, right: 30, left: 20, bottom: 20 }}
        >
          <defs>
            <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10b981" stopOpacity={0.4} />
              <stop offset="50%" stopColor="#14b8a6" stopOpacity={0.2} />
              <stop offset="100%" stopColor="#14b8a6" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="previousGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#64748b" stopOpacity={0.2} />
              <stop offset="100%" stopColor="#64748b" stopOpacity={0} />
            </linearGradient>
          </defs>
          
          <CartesianGrid 
            strokeDasharray="3 3" 
            stroke="hsl(var(--border))" 
            opacity={0.3}
            vertical={false}
          />
          
          <XAxis 
            dataKey="date" 
            stroke="hsl(var(--muted-foreground))"
            fontSize={12}
            tickLine={false}
            axisLine={{ stroke: 'hsl(var(--border))' }}
            dy={10}
          />
          
          <YAxis 
            stroke="hsl(var(--muted-foreground))"
            fontSize={12}
            tickLine={false}
            axisLine={false}
            tickFormatter={formatYAxis}
            width={70}
          />
          
          <Tooltip content={<CustomTooltip />} />
          
          {previousData && previousData.length > 0 && (
            <Legend 
              verticalAlign="top" 
              height={36}
              formatter={(value) => (
                <span className="text-sm text-muted-foreground">
                  {value === 'revenue' ? 'Aktueller Zeitraum' : 'Vorperiode'}
                </span>
              )}
            />
          )}
          
          {/* Vorperiode (falls vorhanden) */}
          {previousData && previousData.length > 0 && (
            <Area
              type="monotone"
              dataKey="previous"
              stroke="#64748b"
              strokeWidth={2}
              strokeDasharray="5 5"
              fill="url(#previousGradient)"
              animationDuration={1000}
              animationBegin={300}
            />
          )}
          
          {/* Aktuelle Periode */}
          <Area
            type="monotone"
            dataKey="revenue"
            stroke="url(#revenueStroke)"
            strokeWidth={3}
            fill="url(#revenueGradient)"
            animationDuration={1000}
            dot={false}
            activeDot={{
              r: 6,
              stroke: '#10b981',
              strokeWidth: 2,
              fill: 'hsl(var(--background))',
            }}
          />
          
          <defs>
            <linearGradient id="revenueStroke" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#10b981" />
              <stop offset="100%" stopColor="#14b8a6" />
            </linearGradient>
          </defs>
        </AreaChart>
      </ResponsiveContainer>
      
      {/* Bottom Stats */}
      {comparison && (
        <div className="flex items-center justify-center gap-6 mt-4 pt-4 border-t border-border/50">
          <div className="flex items-center gap-2">
            <div className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${
              comparison.change_percentage >= 0 
                ? 'bg-emerald-500/10 text-emerald-500' 
                : 'bg-red-500/10 text-red-500'
            }`}>
              {comparison.change_percentage >= 0 ? '↑' : '↓'}
              {Math.abs(comparison.change_percentage).toFixed(1)}%
            </div>
            <span className="text-sm text-muted-foreground">vs. Vorperiode</span>
          </div>
        </div>
      )}
    </div>
  );
}

