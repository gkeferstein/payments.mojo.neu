/**
 * Tests for LoadingOverlay Component
 */

import { render, screen, waitFor, act } from '@testing-library/react';
import { LoadingOverlay } from '../LoadingOverlay';

describe('LoadingOverlay', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  it('should render when isActive is true', async () => {
    render(<LoadingOverlay title="Loading..." isActive={true} />);

    // Wait for fade-in animation
    act(() => {
      jest.advanceTimersByTime(10);
    });

    await waitFor(() => {
      expect(screen.getByText('Loading...')).toBeInTheDocument();
    });
  });

  it('should not render when isActive is false', () => {
    render(<LoadingOverlay title="Loading..." isActive={false} />);

    expect(screen.queryByText('Loading...')).not.toBeInTheDocument();
  });

  it('should display title', async () => {
    render(<LoadingOverlay title="Test Title" isActive={true} />);

    act(() => {
      jest.advanceTimersByTime(10);
    });

    await waitFor(() => {
      expect(screen.getByText('Test Title')).toBeInTheDocument();
    });
  });

  it('should display message when provided', async () => {
    render(
      <LoadingOverlay
        title="Loading..."
        message="Please wait..."
        isActive={true}
      />
    );

    act(() => {
      jest.advanceTimersByTime(10);
    });

    await waitFor(() => {
      expect(screen.getByText('Please wait...')).toBeInTheDocument();
    });
  });

  it('should not display message when not provided', async () => {
    render(<LoadingOverlay title="Loading..." isActive={true} />);

    act(() => {
      jest.advanceTimersByTime(10);
    });

    await waitFor(() => {
      expect(screen.getByText('Loading...')).toBeInTheDocument();
    });

    expect(screen.queryByText(/Please wait/i)).not.toBeInTheDocument();
  });

  it('should display phase progress when phase and totalPhases are provided', async () => {
    render(
      <LoadingOverlay
        title="Loading..."
        phase={2}
        totalPhases={5}
        isActive={true}
      />
    );

    act(() => {
      jest.advanceTimersByTime(10);
    });

    await waitFor(() => {
      expect(screen.getByText('Schritt 2 von 5')).toBeInTheDocument();
    });
  });

  it('should not display phase progress when phase is 0', async () => {
    render(
      <LoadingOverlay
        title="Loading..."
        phase={0}
        totalPhases={5}
        isActive={true}
      />
    );

    act(() => {
      jest.advanceTimersByTime(10);
    });

    await waitFor(() => {
      expect(screen.getByText('Loading...')).toBeInTheDocument();
    });

    expect(screen.queryByText(/Schritt/i)).not.toBeInTheDocument();
  });

  it('should have proper ARIA attributes', async () => {
    render(<LoadingOverlay title="Loading..." isActive={true} />);

    act(() => {
      jest.advanceTimersByTime(10);
    });

    await waitFor(() => {
      const dialog = screen.getByRole('dialog');
      expect(dialog).toHaveAttribute('aria-labelledby', 'loading-title');
      expect(dialog).toHaveAttribute('aria-live', 'polite');
    });
  });

  it('should call onClose after timeout when provided', async () => {
    const onClose = jest.fn();

    render(<LoadingOverlay title="Loading..." isActive={true} onClose={onClose} />);

    act(() => {
      jest.advanceTimersByTime(10);
    });

    await waitFor(() => {
      expect(screen.getByText('Loading...')).toBeInTheDocument();
    });

    // Fast-forward 10 seconds + 300ms for fade-out
    act(() => {
      jest.advanceTimersByTime(10000);
    });

    await waitFor(() => {
      expect(onClose).not.toHaveBeenCalled();
    });

    act(() => {
      jest.advanceTimersByTime(300);
    });

    await waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  it('should not call onClose when not provided', async () => {
    render(<LoadingOverlay title="Loading..." isActive={true} />);

    act(() => {
      jest.advanceTimersByTime(10);
    });

    await waitFor(() => {
      expect(screen.getByText('Loading...')).toBeInTheDocument();
    });

    act(() => {
      jest.advanceTimersByTime(10000);
    });

    // Should not throw error
    expect(screen.getByText('Loading...')).toBeInTheDocument();
  });

  it('should handle isActive change', async () => {
    const { rerender } = render(
      <LoadingOverlay title="Loading..." isActive={true} />
    );

    act(() => {
      jest.advanceTimersByTime(10);
    });

    await waitFor(() => {
      expect(screen.getByText('Loading...')).toBeInTheDocument();
    });

    // Change to inactive
    rerender(<LoadingOverlay title="Loading..." isActive={false} />);

    act(() => {
      jest.advanceTimersByTime(200);
    });

    await waitFor(() => {
      expect(screen.queryByText('Loading...')).not.toBeInTheDocument();
    });
  });

  it('should clean up timeout on unmount', () => {
    const onClose = jest.fn();

    const { unmount } = render(
      <LoadingOverlay title="Loading..." isActive={true} onClose={onClose} />
    );

    act(() => {
      jest.advanceTimersByTime(10);
    });

    unmount();

    // Fast-forward past timeout
    act(() => {
      jest.advanceTimersByTime(10000);
    });

    // onClose should not be called after unmount
    expect(onClose).not.toHaveBeenCalled();
  });
});
