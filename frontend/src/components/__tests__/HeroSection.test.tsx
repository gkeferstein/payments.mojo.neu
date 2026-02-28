/**
 * Tests for HeroSection Component
 */

import { render, screen, waitFor } from '@testing-library/react';
import { HeroSection } from '../landing/sections/HeroSection';
import { useRegistrationStatus } from '@/hooks/useRegistrationStatus';
import { useRouter } from 'next/navigation';

jest.mock('@/hooks/useRegistrationStatus');
jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
}));

describe('HeroSection', () => {
  const mockUseRegistrationStatus = useRegistrationStatus as jest.Mock;
  const mockOnCTAClick = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    mockUseRegistrationStatus.mockReturnValue({
      isOpen: true,
      isLoading: false,
    });
    (useRouter as jest.Mock).mockReturnValue({ push: jest.fn() });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('should render hero section', () => {
    render(<HeroSection onCTAClick={mockOnCTAClick} />);

    expect(screen.getByText(/Du bist/i)).toBeInTheDocument();
    expect(screen.getByText(/kein Buchhalter/i)).toBeInTheDocument();
  });

  it('should rotate identities', async () => {
    render(<HeroSection onCTAClick={mockOnCTAClick} />);

    // Initial identity should be visible
    expect(screen.getByText('Gesundheitsprofi')).toBeInTheDocument();

    // Fast-forward 3 seconds
    jest.advanceTimersByTime(3000);

    await waitFor(() => {
      // Should have rotated to next identity
      expect(screen.getByText('Unternehmer')).toBeInTheDocument();
    });
  });

  it('should call onCTAClick when CTA button is clicked', () => {
    render(<HeroSection onCTAClick={mockOnCTAClick} />);

    const ctaButton = screen.getByText('Kostenfrei Starten');
    ctaButton.click();

    expect(mockOnCTAClick).toHaveBeenCalled();
  });

  it('should show trust signals', () => {
    render(<HeroSection onCTAClick={mockOnCTAClick} />);

    expect(screen.getByText(/Keine Kreditkarte nötig/i)).toBeInTheDocument();
    expect(screen.getByText(/DSGVO & GoBD konform/i)).toBeInTheDocument();
    expect(screen.getByText(/Jederzeit kündbar/i)).toBeInTheDocument();
    expect(screen.getByText(/Keine Grundgebühr/i)).toBeInTheDocument();
  });
});
