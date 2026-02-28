/**
 * Tests for ChannelBreakdownChart Component
 */

import { render, screen } from '@testing-library/react';
import { ChannelBreakdownChart } from '../charts/ChannelBreakdownChart';

// Mock recharts
jest.mock('recharts', () => ({
  PieChart: ({ children }: { children?: React.ReactNode }) => <div data-testid="pie-chart">{children}</div>,
  Pie: ({ children }: { children?: React.ReactNode }) => <div data-testid="pie">{children}</div>,
  Cell: () => <div data-testid="cell" />,
  ResponsiveContainer: ({ children }: { children?: React.ReactNode }) => <div data-testid="responsive-container">{children}</div>,
  Sector: () => <div data-testid="sector" />,
}));

describe('ChannelBreakdownChart', () => {
  it('should render empty state when no data', () => {
    render(<ChannelBreakdownChart data={[]} />);

    expect(screen.getByText(/Noch keine Daten verfügbar/i)).toBeInTheDocument();
  });

  it('should render chart with data', () => {
    const data = [
      { name: 'woocommerce', revenue: 1000, count: 10 },
      { name: 'pos', revenue: 500, count: 5 },
    ];

    render(<ChannelBreakdownChart data={data} />);

    expect(screen.getByTestId('pie-chart')).toBeInTheDocument();
  });

  it('should display total revenue in center', () => {
    const data = [
      { name: 'woocommerce', revenue: 1000, count: 10 },
      { name: 'pos', revenue: 500, count: 5 },
    ];

    render(<ChannelBreakdownChart data={data} />);

    // Check for total revenue (1500) - can be formatted differently
    const totalText = screen.queryByText(/1[.,]500/i) || screen.queryByText(/1500/i);
    expect(totalText).toBeInTheDocument();
  });

  it('should show legend items', () => {
    const data = [
      { name: 'woocommerce', revenue: 1000, count: 10 },
      { name: 'pos', revenue: 500, count: 5 },
    ];

    render(<ChannelBreakdownChart data={data} />);

    expect(screen.getByText('Online-Shop')).toBeInTheDocument();
    expect(screen.getByText('Vor Ort')).toBeInTheDocument();
  });
});
