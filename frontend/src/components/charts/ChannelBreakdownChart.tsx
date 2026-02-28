'use client';

/**
 * Channel Breakdown Chart
 * Elegantes Donut-Chart für Einnahmequellen
 * Mit animierter Legende und Prozentanzeige
 */

import { useMemo, useState } from 'react';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Sector,
} from 'recharts';
import { formatCurrency } from '@/lib/utils';

interface ChannelData {
  name: string;
  revenue: number;
  count: number;
}

interface ChannelBreakdownChartProps {
  data: ChannelData[];
}

// Channel-spezifische Farben und Icons
const CHANNEL_CONFIG: Record<string, { color: string; gradient: string; label: string; icon: string }> = {
  woocommerce: { 
    color: '#8b5cf6', 
    gradient: 'from-violet-500 to-purple-600',
    label: 'Online-Shop',
    icon: '🛒'
  },
  pos: { 
    color: '#3b82f6', 
    gradient: 'from-blue-500 to-cyan-500',
    label: 'Vor Ort',
    icon: '💳'
  },
  mobile: { 
    color: '#10b981', 
    gradient: 'from-emerald-500 to-teal-500',
    label: 'Handy',
    icon: '📱'
  },
  b2b: { 
    color: '#f59e0b', 
    gradient: 'from-amber-500 to-orange-500',
    label: 'Geschäftskunden',
    icon: '🏢'
  },
  unknown: { 
    color: '#6b7280', 
    gradient: 'from-slate-500 to-gray-600',
    label: 'Sonstige',
    icon: '📦'
  },
};

import type { PieSectorDataItem } from 'recharts';

interface ActiveShapeProps extends PieSectorDataItem {
  cx: number;
  cy: number;
  innerRadius: number;
  outerRadius: number;
  startAngle: number;
  endAngle: number;
  fill: string;
}

const renderActiveShape = (props: ActiveShapeProps) => {
  const {
    cx, cy, innerRadius, outerRadius, startAngle, endAngle,
    fill,
  } = props;

  return (
    <g>
      <Sector
        cx={cx}
        cy={cy}
        innerRadius={innerRadius}
        outerRadius={outerRadius + 8}
        startAngle={startAngle}
        endAngle={endAngle}
        fill={fill}
        style={{
          filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.25))',
          transition: 'all 0.3s ease',
        }}
      />
      <Sector
        cx={cx}
        cy={cy}
        startAngle={startAngle}
        endAngle={endAngle}
        innerRadius={outerRadius + 12}
        outerRadius={outerRadius + 16}
        fill={fill}
        opacity={0.3}
      />
    </g>
  );
};

export function ChannelBreakdownChart({ data }: ChannelBreakdownChartProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  // Transform data with colors and calculate total
  const { chartData, total } = useMemo(() => {
    if (!data || data.length === 0) return { chartData: [], total: 0 };
    
    const total = data.reduce((sum, item) => sum + item.revenue, 0);
    
    const chartData = data.map((item) => {
      const config = CHANNEL_CONFIG[item.name.toLowerCase()] || CHANNEL_CONFIG.unknown;
      return {
        ...item,
        label: config.label,
        color: config.color,
        gradient: config.gradient,
        icon: config.icon,
        percentage: total > 0 ? (item.revenue / total) * 100 : 0,
      };
    }).sort((a, b) => b.revenue - a.revenue);
    
    return { chartData, total };
  }, [data]);

  if (!chartData || chartData.length === 0) {
    return (
      <div className="flex items-center justify-center h-[300px] text-muted-foreground">
        <div className="text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-muted/50 flex items-center justify-center">
            <span className="text-2xl">📊</span>
          </div>
          <p className="font-medium">Noch keine Daten verfügbar</p>
          <p className="text-sm text-muted-foreground/70 mt-1">Zahlungswege werden hier angezeigt</p>
        </div>
      </div>
    );
  }

  const activeData = activeIndex !== null ? chartData[activeIndex] : null;

  return (
    <div className="flex flex-col lg:flex-row items-center gap-6">
      {/* Donut Chart */}
      <div className="relative w-full lg:w-1/2 h-[280px]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartData}
              cx="50%"
              cy="50%"
              innerRadius={70}
              outerRadius={100}
              paddingAngle={3}
              dataKey="revenue"
              activeShape={activeIndex !== null ? (renderActiveShape as (props: unknown) => React.ReactElement) : undefined}
              onMouseEnter={(_data: unknown, index: number) => setActiveIndex(index)}
              onMouseLeave={() => setActiveIndex(null)}
              animationBegin={0}
              animationDuration={800}
            >
              {chartData.map((entry, index) => (
                <Cell 
                  key={`cell-${index}`} 
                  fill={entry.color}
                  style={{
                    cursor: 'pointer',
                    transition: 'all 0.3s ease',
                  }}
                />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        
        {/* Center Content */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="text-center">
            {activeData ? (
              <>
                <span className="text-2xl mb-1 block">{activeData.icon}</span>
                <p className="text-lg font-bold">{formatCurrency(activeData.revenue)}</p>
                <p className="text-xs text-muted-foreground">{activeData.label}</p>
              </>
            ) : (
              <>
                <p className="text-2xl font-bold">{formatCurrency(total)}</p>
                <p className="text-xs text-muted-foreground">Gesamt</p>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="w-full lg:w-1/2 space-y-3">
        {chartData.map((item, index) => (
          <div
            key={item.name}
            className={`flex items-center gap-3 p-3 rounded-xl transition-all duration-200 cursor-pointer ${
              activeIndex === index 
                ? 'bg-muted/80 scale-[1.02]' 
                : 'hover:bg-muted/50'
            }`}
            onMouseEnter={() => setActiveIndex(index)}
            onMouseLeave={() => setActiveIndex(null)}
          >
            {/* Color indicator with icon */}
            <div 
              className={`w-10 h-10 rounded-lg flex items-center justify-center text-lg bg-gradient-to-br ${item.gradient}`}
              style={{ boxShadow: `0 4px 12px ${item.color}40` }}
            >
              {item.icon}
            </div>
            
            {/* Info */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <p className="font-medium truncate">{item.label}</p>
                <p className="font-bold">{formatCurrency(item.revenue)}</p>
              </div>
              <div className="flex items-center justify-between mt-1">
                <p className="text-xs text-muted-foreground">
                  {item.count} Transaktionen
                </p>
                <p className="text-xs font-medium text-muted-foreground">
                  {item.percentage.toFixed(1)}%
                </p>
              </div>
              
              {/* Progress bar */}
              <div className="mt-2 h-1.5 bg-muted rounded-full overflow-hidden">
                <div 
                  className={`h-full rounded-full bg-gradient-to-r ${item.gradient}`}
                  style={{ 
                    width: `${item.percentage}%`,
                    transition: 'width 0.5s ease-out',
                  }}
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

