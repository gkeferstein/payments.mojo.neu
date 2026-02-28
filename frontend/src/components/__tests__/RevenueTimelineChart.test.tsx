/**
 * Tests for RevenueTimelineChart Component
 */

import { render, screen } from '@testing-library/react';
import { RevenueTimelineChart } from '../charts/RevenueTimelineChart';

// Mock recharts
jest.mock('recharts', () => ({
  AreaChart: ({ children }: { children?: React.ReactNode }) => <div data-testid="area-chart">{children}</div>,
  Area: () => <div data-testid="area" />,
  XAxis: () => <div data-testid="x-axis" />,
  YAxis: () => <div data-testid="y-axis" />,
  CartesianGrid: () => <div data-testid="grid" />,
  Tooltip: () => <div data-testid="tooltip" />,
  ResponsiveContainer: ({ children }: { children?: React.ReactNode }) => <div data-testid="responsive-container">{children}</div>,
  Legend: () => <div data-testid="legend" />,
}));

describe('RevenueTimelineChart', () => {
  it('should render empty state when no data', () => {
    render(<RevenueTimelineChart data={[]} timeRange="30d" />);

    expect(screen.getByText(/Noch keine Daten für diesen Zeitraum/i)).toBeInTheDocument();
  });

  it('should render chart with data', () => {
    const data = [
      { date: '2024-01-01', revenue: 1000, count: 10 },
      { date: '2024-01-02', revenue: 1500, count: 15 },
    ];

    render(<RevenueTimelineChart data={data} timeRange="30d" />);

    expect(screen.getByTestId('area-chart')).toBeInTheDocument();
  });

  it('should render comparison when previousData provided', () => {
    const data = [
      { date: '2024-01-01', revenue: 1000, count: 10 },
    ];
    const previousData = [
      { date: '2023-12-01', revenue: 800, count: 8 },
    ];

    render(
      <RevenueTimelineChart
        data={data}
        previousData={previousData}
        timeRange="12m"
        comparison={{ change_percentage: 25 }}
      />
    );

    expect(screen.getByTestId('area-chart')).toBeInTheDocument();
    expect(screen.getByText(/vs\. Vorperiode/i)).toBeInTheDocument();
  });
});
