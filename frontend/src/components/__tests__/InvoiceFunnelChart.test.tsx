/**
 * Tests for InvoiceFunnelChart Component
 */

import { render, screen } from '@testing-library/react';
import { InvoiceFunnelChart } from '../charts/InvoiceFunnelChart';

// Mock framer-motion
jest.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: { children?: React.ReactNode; [key: string]: unknown }) => <div {...props}>{children}</div>,
  },
}));

describe('InvoiceFunnelChart', () => {
  it('should render empty state when no data', () => {
    render(<InvoiceFunnelChart data={[]} total={0} />);

    expect(screen.getByText(/Noch keine Buchungen/i)).toBeInTheDocument();
  });

  it('should render funnel with data', () => {
    const data = [
      { stage: 'Draft', count: 10, percentage: 50 },
      { stage: 'Issued', count: 5, percentage: 25 },
      { stage: 'Paid', count: 5, percentage: 25 },
    ];

    render(<InvoiceFunnelChart data={data} total={20} />);

    expect(screen.getByText('Entwurf')).toBeInTheDocument();
    expect(screen.getByText('Offen')).toBeInTheDocument();
    // "Abgeschlossen" appears multiple times (title and legend), so use getAllByText
    expect(screen.getAllByText('Abgeschlossen').length).toBeGreaterThan(0);
  });

  it('should display conversion metrics', () => {
    const data = [
      { stage: 'Draft', count: 10, percentage: 50 },
      { stage: 'Issued', count: 5, percentage: 25 },
      { stage: 'Paid', count: 5, percentage: 25 },
    ];

    render(<InvoiceFunnelChart data={data} total={20} />);

    expect(screen.getByText(/Erfolgsquote/i)).toBeInTheDocument();
    expect(screen.getByText('20')).toBeInTheDocument(); // Total
  });
});
