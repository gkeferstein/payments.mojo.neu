'use client';

/**
 * Invoice Funnel Chart
 * Professionelles Funnel-Diagramm für Rechnungsstatus
 * Draft → Issued → Paid Flow Visualisierung
 */

import { useMemo } from 'react';
import { motion } from 'framer-motion';

interface FunnelData {
  stage: string;
  count: number;
  percentage: number;
}

interface InvoiceFunnelChartProps {
  data: FunnelData[];
  total: number;
}

// Funnel-Konfiguration - Für Buchungen (nicht Rechnungen)
const FUNNEL_CONFIG: Record<string, { 
  color: string; 
  gradient: string;
  bgGradient: string;
  label: string; 
  description: string;
  icon: string;
}> = {
  Draft: {
    color: '#8b5cf6',
    gradient: 'from-violet-500 to-purple-600',
    bgGradient: 'from-violet-500/20 to-purple-600/10',
    label: 'Entwurf',
    description: 'Buchungen in Vorbereitung',
    icon: '📝',
  },
  Issued: {
    color: '#3b82f6',
    gradient: 'from-blue-500 to-cyan-500',
    bgGradient: 'from-blue-500/20 to-cyan-500/10',
    label: 'Offen',
    description: 'Warten auf Abschluss',
    icon: '📤',
  },
  Paid: {
    color: '#10b981',
    gradient: 'from-emerald-500 to-teal-500',
    bgGradient: 'from-emerald-500/20 to-teal-500/10',
    label: 'Abgeschlossen',
    description: 'Erfolgreich abgeschlossen',
    icon: '✅',
  },
};

export function InvoiceFunnelChart({ data, total }: InvoiceFunnelChartProps) {
  // Sortiere Daten in Funnel-Reihenfolge
  const sortedData = useMemo(() => {
    const order = ['Draft', 'Issued', 'Paid'];
    return [...data].sort((a, b) => order.indexOf(a.stage) - order.indexOf(b.stage));
  }, [data]);

  // Berechne Conversion Rates
  const conversionRates = useMemo(() => {
    const draft = data.find(d => d.stage === 'Draft')?.count || 0;
    const issued = data.find(d => d.stage === 'Issued')?.count || 0;
    const paid = data.find(d => d.stage === 'Paid')?.count || 0;
    
    const totalInFlow = draft + issued + paid;
    
    return {
      draftToIssued: draft > 0 ? Math.round((issued / (draft + issued)) * 100) : 0,
      issuedToPaid: issued > 0 ? Math.round((paid / (issued + paid)) * 100) : 0,
      overallSuccess: totalInFlow > 0 ? Math.round((paid / totalInFlow) * 100) : 0,
    };
  }, [data]);

  if (!data || data.length === 0 || total === 0) {
    return (
      <div className="flex items-center justify-center h-[400px] text-muted-foreground">
        <div className="text-center">
          <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-muted/50 flex items-center justify-center">
            <span className="text-3xl">📄</span>
          </div>
          <p className="font-medium text-lg">Noch keine Buchungen</p>
          <p className="text-sm text-muted-foreground/70 mt-1">
            Der Einnahmen-Funnel wird hier angezeigt
          </p>
        </div>
      </div>
    );
  }

  // Berechne maximale Breite für Funnel-Effekt
  const maxCount = Math.max(...data.map(d => d.count));

  return (
    <div className="space-y-8">
      {/* Funnel Visualization */}
      <div className="relative space-y-4">
        {sortedData.map((item, index) => {
          const config = FUNNEL_CONFIG[item.stage] || FUNNEL_CONFIG.Draft;
          const widthPercent = maxCount > 0 ? Math.max((item.count / maxCount) * 100, 30) : 30;
          
          return (
            <motion.div
              key={item.stage}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: index * 0.15 }}
            >
              {/* Stage Card */}
              <div 
                className={`
                  relative mx-auto rounded-2xl overflow-hidden
                  bg-gradient-to-r ${config.bgGradient}
                  border border-border/30
                  transition-all duration-300 hover:scale-[1.02]
                `}
                style={{ 
                  width: `${widthPercent}%`,
                  minWidth: '280px',
                }}
              >
                <div className="p-5">
                  <div className="flex items-center justify-between">
                    {/* Left: Icon & Info */}
                    <div className="flex items-center gap-4">
                      <div 
                        className={`
                          w-14 h-14 rounded-xl flex items-center justify-center text-2xl
                          bg-gradient-to-br ${config.gradient}
                          shadow-lg
                        `}
                        style={{ boxShadow: `0 4px 20px ${config.color}40` }}
                      >
                        {config.icon}
                      </div>
                      <div>
                        <h4 className="font-bold text-lg">{config.label}</h4>
                        <p className="text-sm text-muted-foreground">{config.description}</p>
                      </div>
                    </div>
                    
                    {/* Right: Count & Percentage */}
                    <div className="text-right">
                      <p className="text-3xl font-bold" style={{ color: config.color }}>
                        {item.count}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {item.percentage}% vom Gesamt
                      </p>
                    </div>
                  </div>
                  
                  {/* Progress Bar */}
                  <div className="mt-4 h-2 bg-muted/30 rounded-full overflow-hidden">
                    <motion.div
                      className={`h-full rounded-full bg-gradient-to-r ${config.gradient}`}
                      initial={{ width: 0 }}
                      animate={{ width: `${item.percentage}%` }}
                      transition={{ duration: 0.8, delay: index * 0.15 + 0.3 }}
                    />
                  </div>
                </div>
              </div>
              
              {/* Connector Arrow */}
              {index < sortedData.length - 1 && (
                <div className="flex justify-center py-2">
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: index * 0.15 + 0.5 }}
                    className="flex flex-col items-center text-muted-foreground"
                  >
                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                    </svg>
                  </motion.div>
                </div>
              )}
            </motion.div>
          );
        })}
      </div>

      {/* Conversion Metrics */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.8 }}
        className="grid grid-cols-3 gap-4 pt-6 border-t border-border/50"
      >
        {/* Overall Success Rate */}
        <div className="text-center p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
          <div className="flex items-center justify-center gap-2 mb-2">
            <span className="text-2xl">🎯</span>
          </div>
          <p className="text-3xl font-bold text-emerald-500">{conversionRates.overallSuccess}%</p>
          <p className="text-xs text-muted-foreground mt-1">Erfolgsquote</p>
        </div>

        {/* Total Bookings */}
        <div className="text-center p-4 rounded-xl bg-muted/30 border border-border/50">
          <div className="flex items-center justify-center gap-2 mb-2">
            <span className="text-2xl">📋</span>
          </div>
          <p className="text-3xl font-bold">{total}</p>
          <p className="text-xs text-muted-foreground mt-1">Buchungen gesamt</p>
        </div>

        {/* Completed Count */}
        <div className="text-center p-4 rounded-xl bg-blue-500/10 border border-blue-500/20">
          <div className="flex items-center justify-center gap-2 mb-2">
            <span className="text-2xl">💰</span>
          </div>
          <p className="text-3xl font-bold text-blue-500">
            {data.find(d => d.stage === 'Paid')?.count || 0}
          </p>
          <p className="text-xs text-muted-foreground mt-1">Abgeschlossen</p>
        </div>
      </motion.div>

      {/* Legend */}
      <div className="flex items-center justify-center gap-6 text-sm">
        {sortedData.map((item) => {
          const config = FUNNEL_CONFIG[item.stage] || FUNNEL_CONFIG.Draft;
          return (
            <div key={item.stage} className="flex items-center gap-2">
              <div 
                className={`w-3 h-3 rounded-full bg-gradient-to-r ${config.gradient}`}
              />
              <span className="text-muted-foreground">{config.label}: {item.count}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
