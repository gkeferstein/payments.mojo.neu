/**
 * Tests for WeekdayHeatmap Component
 */

import { render, screen } from '@testing-library/react';
import { WeekdayHeatmap } from '../charts/WeekdayHeatmap';

describe('WeekdayHeatmap', () => {
  it('should render empty state when no data', () => {
    render(<WeekdayHeatmap data={[]} />);

    expect(screen.getByText(/Noch keine Daten verfügbar/i)).toBeInTheDocument();
  });

  it('should render heatmap with data', () => {
    const data = [
      { name: 'Montag', revenue: 1000, count: 10 },
      { name: 'Dienstag', revenue: 1500, count: 15 },
      { name: 'Mittwoch', revenue: 800, count: 8 },
    ];

    render(<WeekdayHeatmap data={data} />);

    // "Montag" appears multiple times (in heatmap and bar chart), so use getAllByText
    expect(screen.getAllByText('Montag').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Dienstag').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Mittwoch').length).toBeGreaterThan(0);
  });

  it('should highlight best day', () => {
    const data = [
      { name: 'Montag', revenue: 1000, count: 10 },
      { name: 'Dienstag', revenue: 1500, count: 15 },
    ];

    render(<WeekdayHeatmap data={data} />);

    expect(screen.getByText(/Stärkster Tag/i)).toBeInTheDocument();
  });
});
