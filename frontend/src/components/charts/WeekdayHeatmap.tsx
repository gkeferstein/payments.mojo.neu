'use client';

/**
 * Weekday Heatmap Chart
 * Visualisiert die stärksten Umsatztage als moderne Heatmap-Balken
 */

import { useMemo } from 'react';
import { formatCurrency } from '@/lib/utils';

interface WeekdayData {
  name: string;
  revenue: number;
  count: number;
}

interface WeekdayHeatmapProps {
  data: WeekdayData[];
}

// Wochentage in deutscher Reihenfolge (Montag zuerst)
const WEEKDAY_ORDER = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const WEEKDAY_SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

export function WeekdayHeatmap({ data }: WeekdayHeatmapProps) {
  const { sortedData, maxRevenue, totalRevenue } = useMemo(() => {
    if (!data || data.length === 0) {
      return { sortedData: [], maxRevenue: 0, totalRevenue: 0 };
    }

    // Sortiere nach deutscher Wochentags-Reihenfolge
    const sortedData = [...data].sort((a, b) => {
      const indexA = WEEKDAY_ORDER.indexOf(a.name);
      const indexB = WEEKDAY_ORDER.indexOf(b.name);
      return indexA - indexB;
    });

    const maxRevenue = Math.max(...data.map(d => d.revenue));
    const totalRevenue = data.reduce((sum, d) => sum + d.revenue, 0);

    return { sortedData, maxRevenue, totalRevenue };
  }, [data]);

  if (!sortedData || sortedData.length === 0) {
    return (
      <div className="flex items-center justify-center h-[300px] text-muted-foreground">
        <div className="text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-muted/50 flex items-center justify-center">
            <span className="text-2xl">📅</span>
          </div>
          <p className="font-medium">Noch keine Daten verfügbar</p>
          <p className="text-sm text-muted-foreground/70 mt-1">Wochentag-Analyse wird hier angezeigt</p>
        </div>
      </div>
    );
  }

  // Berechne Intensität für Heatmap-Farbe
  const getIntensity = (revenue: number) => {
    if (maxRevenue === 0) return 0;
    return revenue / maxRevenue;
  };

  // Generiere Farbe basierend auf Intensität
  const getColor = (intensity: number) => {
    // Von Slate zu Emerald Gradient
    if (intensity < 0.2) return { bg: 'bg-slate-500/20', text: 'text-slate-400' };
    if (intensity < 0.4) return { bg: 'bg-emerald-500/30', text: 'text-emerald-400' };
    if (intensity < 0.6) return { bg: 'bg-emerald-500/50', text: 'text-emerald-500' };
    if (intensity < 0.8) return { bg: 'bg-emerald-500/70', text: 'text-emerald-500' };
    return { bg: 'bg-emerald-500', text: 'text-white' };
  };

  // Finde den besten Tag
  const bestDay = sortedData.reduce((best, current) => 
    current.revenue > best.revenue ? current : best
  , sortedData[0]);

  return (
    <div className="space-y-6">
      {/* Heatmap Grid */}
      <div className="grid grid-cols-7 gap-2">
        {sortedData.map((day, index) => {
          const intensity = getIntensity(day.revenue);
          const colors = getColor(intensity);
          const isBest = day.name === bestDay.name;
          const percentage = totalRevenue > 0 ? (day.revenue / totalRevenue * 100) : 0;
          
          return (
            <div key={day.name} className="group relative">
              {/* Tag-Box */}
              <div
                className={`
                  aspect-square rounded-xl flex flex-col items-center justify-center
                  transition-all duration-300 cursor-pointer
                  ${colors.bg}
                  ${isBest ? 'ring-2 ring-emerald-500 ring-offset-2 ring-offset-background' : ''}
                  hover:scale-105 hover:shadow-lg
                `}
              >
                <span className={`text-xs font-bold ${colors.text}`}>
                  {WEEKDAY_SHORT[index]}
                </span>
                <span className={`text-lg font-bold mt-1 ${colors.text}`}>
                  {formatCurrency(day.revenue).replace(/\s€$/, '').replace('€', '')}
                </span>
                {isBest && (
                  <span className="absolute -top-2 -right-2 text-lg">🏆</span>
                )}
              </div>
              
              {/* Hover Tooltip */}
              <div className="
                absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-2
                bg-background/95 backdrop-blur-sm border border-border/50 rounded-lg shadow-xl
                opacity-0 group-hover:opacity-100 transition-opacity duration-200
                pointer-events-none z-10 min-w-[140px]
              ">
                <p className="font-semibold text-center">{day.name}</p>
                <p className="text-emerald-500 font-bold text-center">{formatCurrency(day.revenue)}</p>
                <div className="flex justify-between text-xs text-muted-foreground mt-1">
                  <span>{day.count} Zahlungen</span>
                  <span>{percentage.toFixed(1)}%</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Horizontal Bar Chart für Details */}
      <div className="space-y-3">
        {sortedData
          .sort((a, b) => b.revenue - a.revenue) // Sortiere nach Umsatz für Balken
          .map((day) => {
            const barWidth = maxRevenue > 0 ? (day.revenue / maxRevenue * 100) : 0;
            const isBest = day.name === bestDay.name;
            
            return (
              <div key={`bar-${day.name}`} className="group">
                <div className="flex items-center gap-3">
                  {/* Tag Name */}
                  <div className="w-24 flex items-center gap-2">
                    <span className="text-sm font-medium">{day.name}</span>
                    {isBest && <span className="text-xs">🏆</span>}
                  </div>
                  
                  {/* Bar */}
                  <div className="flex-1 h-8 bg-muted/30 rounded-lg overflow-hidden relative">
                    <div
                      className={`
                        h-full rounded-lg transition-all duration-500 ease-out
                        ${isBest 
                          ? 'bg-gradient-to-r from-emerald-500 to-teal-400' 
                          : 'bg-gradient-to-r from-slate-500/60 to-slate-400/60'
                        }
                      `}
                      style={{ width: `${barWidth}%` }}
                    >
                      <div className="absolute inset-0 flex items-center justify-end pr-3">
                        <span className={`text-xs font-bold ${barWidth > 50 ? 'text-white' : 'text-foreground'}`}>
                          {formatCurrency(day.revenue)}
                        </span>
                      </div>
                    </div>
                  </div>
                  
                  {/* Count */}
                  <div className="w-20 text-right">
                    <span className="text-xs text-muted-foreground">
                      {day.count} Zahlungen
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
      </div>

      {/* Summary */}
      <div className="flex items-center justify-center gap-6 pt-4 border-t border-border/50">
        <div className="text-center">
          <p className="text-2xl font-bold text-emerald-500">{bestDay.name}</p>
          <p className="text-xs text-muted-foreground">Stärkster Tag</p>
        </div>
        <div className="w-px h-8 bg-border" />
        <div className="text-center">
          <p className="text-2xl font-bold">{formatCurrency(bestDay.revenue)}</p>
          <p className="text-xs text-muted-foreground">Höchster Tagesumsatz</p>
        </div>
        <div className="w-px h-8 bg-border" />
        <div className="text-center">
          <p className="text-2xl font-bold">{bestDay.count}</p>
          <p className="text-xs text-muted-foreground">Transaktionen</p>
        </div>
      </div>
    </div>
  );
}




