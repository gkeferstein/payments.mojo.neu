/**
 * Tests for Stats Page Logic
 */

describe('Stats Page Logic', () => {
  it('should calculate comparison percentage', () => {
    const calculateChange = (current: number, previous: number): number => {
      if (previous === 0) return current > 0 ? 100 : 0;
      return Math.round(((current - previous) / previous) * 100);
    };

    expect(calculateChange(100, 80)).toBe(25);
    expect(calculateChange(80, 100)).toBe(-20);
    expect(calculateChange(100, 0)).toBe(100);
    expect(calculateChange(0, 0)).toBe(0);
  });

  it('should format currency correctly', () => {
    const formatCurrency = (value: number): string => {
      return new Intl.NumberFormat('de-DE', {
        style: 'currency',
        currency: 'EUR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      }).format(value);
    };

    expect(formatCurrency(1000)).toContain('1.000');
    expect(formatCurrency(500)).toContain('500');
  });

  it('should filter timeline data by date range', () => {
    const data = [
      { date: '2024-01-01', revenue: 100, count: 1 },
      { date: '2024-01-15', revenue: 200, count: 2 },
      { date: '2024-02-01', revenue: 300, count: 3 },
    ];

    const filtered = data.filter(item => item.date.startsWith('2024-01'));

    expect(filtered).toHaveLength(2);
  });
});
