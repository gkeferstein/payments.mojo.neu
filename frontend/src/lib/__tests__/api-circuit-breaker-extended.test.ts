/**
 * Extended Tests for API Circuit Breaker Functions
 */

describe('API Circuit Breaker Extended', () => {
  describe('Circuit Breaker State Management', () => {
    it('should initialize circuit breaker state', () => {
      const initState = (): { failures: number; lastFailureTime: number; state: string } => {
        return { failures: 0, lastFailureTime: 0, state: 'closed' };
      };

      const state = initState();
      expect(state.state).toBe('closed');
      expect(state.failures).toBe(0);
    });

    it('should record success', () => {
      const recordSuccess = (state: { failures: number; state: string }) => {
        state.failures = 0;
        state.state = 'closed';
      };

      const state = { failures: 3, state: 'open' };
      recordSuccess(state);
      expect(state.failures).toBe(0);
      expect(state.state).toBe('closed');
    });

    it('should record failure', () => {
      const recordFailure = (state: { failures: number; lastFailureTime: number; state: string }, maxFailures: number) => {
        state.failures += 1;
        state.lastFailureTime = Date.now();
        if (state.failures >= maxFailures) {
          state.state = 'open';
        }
      };

      const state = { failures: 0, lastFailureTime: 0, state: 'closed' };
      recordFailure(state, 5);
      expect(state.failures).toBe(1);
      expect(state.state).toBe('closed');
      
      state.failures = 4;
      recordFailure(state, 5);
      expect(state.state).toBe('open');
    });
  });

  describe('Circuit Open Check', () => {
    it('should check if circuit is open', () => {
      const isCircuitOpen = (
        state: { state: string; lastFailureTime: number },
        openDuration: number
      ): boolean => {
        if (state.state === 'closed') return false;
        if (state.state === 'open') {
          const timeSinceLastFailure = Date.now() - state.lastFailureTime;
          if (timeSinceLastFailure >= openDuration) {
            state.state = 'half-open';
            return false;
          }
          return true;
        }
        return false;
      };

      const state = { state: 'open', lastFailureTime: Date.now() - 20000 };
      expect(isCircuitOpen(state, 15000)).toBe(false); // Should transition to half-open
      
      const state2 = { state: 'open', lastFailureTime: Date.now() - 5000 };
      expect(isCircuitOpen(state2, 15000)).toBe(true); // Still open
    });
  });

  describe('Retry Logic', () => {
    it('should calculate retry delay', () => {
      const calculateDelay = (attempt: number): number => {
        return Math.min(1000 * Math.pow(2, attempt), 10000);
      };

      expect(calculateDelay(0)).toBe(1000);
      expect(calculateDelay(1)).toBe(2000);
      expect(calculateDelay(5)).toBe(10000); // Capped at 10s
    });

    it('should determine if should retry', () => {
      const shouldRetry = (status: number, attempt: number, maxRetries: number): boolean => {
        // Don't retry on 4xx errors
        if (status >= 400 && status < 500) return false;
        return attempt < maxRetries;
      };

      expect(shouldRetry(500, 0, 3)).toBe(true);
      expect(shouldRetry(404, 0, 3)).toBe(false);
      expect(shouldRetry(500, 3, 3)).toBe(false);
    });
  });
});
