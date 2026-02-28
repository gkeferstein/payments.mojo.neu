/**
 * Circuit Breaker Unit Tests
 */

import {
  CircuitBreaker,
  CircuitState,
  CircuitOpenError,
  circuitBreakerRegistry,
} from '../../src/utils/circuit-breaker';

describe('CircuitBreaker', () => {
  let breaker: CircuitBreaker;

  beforeEach(() => {
    breaker = new CircuitBreaker({
      name: 'test-breaker',
      failureThreshold: 3,
      resetTimeout: 100, // 100ms for fast tests
      successThreshold: 2,
    });
  });

  describe('Initial State', () => {
    it('should start in CLOSED state', () => {
      expect(breaker.getState()).toBe(CircuitState.CLOSED);
    });

    it('should have empty stats initially', () => {
      const stats = breaker.getStats();
      expect(stats.failures).toBe(0);
      expect(stats.successes).toBe(0);
      expect(stats.totalCalls).toBe(0);
      expect(stats.failedCalls).toBe(0);
      expect(stats.openedAt).toBeNull();
    });
  });

  describe('Successful Calls', () => {
    it('should pass through successful calls', async () => {
      const result = await breaker.execute(async () => 'success');
      expect(result).toBe('success');
    });

    it('should track successful calls', async () => {
      await breaker.execute(async () => 'ok');
      await breaker.execute(async () => 'ok');

      const stats = breaker.getStats();
      expect(stats.totalCalls).toBe(2);
      expect(stats.successes).toBe(2);
      expect(stats.failures).toBe(0);
    });

    it('should reset failure count on success', async () => {
      // Cause some failures (but not enough to open)
      for (let i = 0; i < 2; i++) {
        try {
          await breaker.execute(async () => {
            throw new Error('fail');
          });
        } catch {}
      }

      // Now succeed
      await breaker.execute(async () => 'ok');

      const stats = breaker.getStats();
      expect(stats.failures).toBe(0); // Reset after success
    });
  });

  describe('Failed Calls', () => {
    it('should propagate errors', async () => {
      await expect(
        breaker.execute(async () => {
          throw new Error('test error');
        })
      ).rejects.toThrow('test error');
    });

    it('should track failed calls', async () => {
      try {
        await breaker.execute(async () => {
          throw new Error('fail');
        });
      } catch {}

      const stats = breaker.getStats();
      expect(stats.failures).toBe(1);
      expect(stats.failedCalls).toBe(1);
    });
  });

  describe('Circuit Opening', () => {
    it('should open after reaching failure threshold', async () => {
      // Cause enough failures to open
      for (let i = 0; i < 3; i++) {
        try {
          await breaker.execute(async () => {
            throw new Error('fail');
          });
        } catch {}
      }

      expect(breaker.getState()).toBe(CircuitState.OPEN);
    });

    it('should fail fast when open', async () => {
      // Open the circuit
      for (let i = 0; i < 3; i++) {
        try {
          await breaker.execute(async () => {
            throw new Error('fail');
          });
        } catch {}
      }

      // Next call should fail fast
      await expect(breaker.execute(async () => 'ok')).rejects.toThrow(CircuitOpenError);
    });

    it('should include circuit info in CircuitOpenError', async () => {
      // Open the circuit
      for (let i = 0; i < 3; i++) {
        try {
          await breaker.execute(async () => {
            throw new Error('fail');
          });
        } catch {}
      }

      try {
        await breaker.execute(async () => 'ok');
        fail('Should have thrown');
      } catch (error: any) {
        expect(error).toBeInstanceOf(CircuitOpenError);
        expect(error.circuitName).toBe('test-breaker');
        expect(error.openedAt).toBeInstanceOf(Date);
        expect(error.resetTimeout).toBe(100);
      }
    });
  });

  describe('Circuit Recovery', () => {
    it('should transition to HALF_OPEN after reset timeout', async () => {
      // Open the circuit
      for (let i = 0; i < 3; i++) {
        try {
          await breaker.execute(async () => {
            throw new Error('fail');
          });
        } catch {}
      }

      expect(breaker.getState()).toBe(CircuitState.OPEN);

      // Wait for reset timeout
      await new Promise((resolve) => setTimeout(resolve, 150));

      // Next call should attempt (HALF_OPEN)
      const result = await breaker.execute(async () => 'recovered');
      expect(result).toBe('recovered');
      // After success threshold, should be CLOSED
    });

    it('should close after success threshold in HALF_OPEN', async () => {
      // Open the circuit
      for (let i = 0; i < 3; i++) {
        try {
          await breaker.execute(async () => {
            throw new Error('fail');
          });
        } catch {}
      }

      // Wait for reset timeout
      await new Promise((resolve) => setTimeout(resolve, 150));

      // Succeed twice (successThreshold = 2)
      await breaker.execute(async () => 'ok');
      await breaker.execute(async () => 'ok');

      expect(breaker.getState()).toBe(CircuitState.CLOSED);
    });

    it('should reopen on failure in HALF_OPEN', async () => {
      // Open the circuit
      for (let i = 0; i < 3; i++) {
        try {
          await breaker.execute(async () => {
            throw new Error('fail');
          });
        } catch {}
      }

      // Wait for reset timeout
      await new Promise((resolve) => setTimeout(resolve, 150));

      // Fail in HALF_OPEN
      try {
        await breaker.execute(async () => {
          throw new Error('still failing');
        });
      } catch {}

      expect(breaker.getState()).toBe(CircuitState.OPEN);
    });
  });

  describe('Force Operations', () => {
    it('should force open', () => {
      breaker.forceOpen();
      expect(breaker.getState()).toBe(CircuitState.OPEN);
    });

    it('should force close', async () => {
      // First open it
      for (let i = 0; i < 3; i++) {
        try {
          await breaker.execute(async () => {
            throw new Error('fail');
          });
        } catch {}
      }

      breaker.forceClose();
      expect(breaker.getState()).toBe(CircuitState.CLOSED);
    });

    it('should reset all stats', async () => {
      // Generate some stats
      await breaker.execute(async () => 'ok');
      try {
        await breaker.execute(async () => {
          throw new Error('fail');
        });
      } catch {}

      breaker.reset();

      const stats = breaker.getStats();
      expect(stats.state).toBe(CircuitState.CLOSED);
      expect(stats.totalCalls).toBe(0);
      expect(stats.failures).toBe(0);
      expect(stats.successes).toBe(0);
    });
  });

  describe('Excluded Errors', () => {
    it('should not count excluded errors toward failure threshold', async () => {
      const breakerWithExclusions = new CircuitBreaker({
        name: 'test-exclusions',
        failureThreshold: 2,
        resetTimeout: 100,
        excludedErrors: ['ValidationError'],
      });

      // Custom error class
      class ValidationError extends Error {
        constructor(message: string) {
          super(message);
          this.name = 'ValidationError';
        }
      }

      // These should not count
      for (let i = 0; i < 5; i++) {
        try {
          await breakerWithExclusions.execute(async () => {
            throw new ValidationError('invalid input');
          });
        } catch {}
      }

      // Circuit should still be closed
      expect(breakerWithExclusions.getState()).toBe(CircuitState.CLOSED);
    });

    it('should not count 4xx status codes toward failure threshold', async () => {
      const breakerWithExclusions = new CircuitBreaker({
        name: 'test-4xx',
        failureThreshold: 2,
        resetTimeout: 100,
      });

      class ClientError extends Error {
        statusCode = 400;
      }

      // 4xx errors should not trip the breaker
      for (let i = 0; i < 5; i++) {
        try {
          await breakerWithExclusions.execute(async () => {
            throw new ClientError('bad request');
          });
        } catch {}
      }

      expect(breakerWithExclusions.getState()).toBe(CircuitState.CLOSED);
    });
  });

  describe('Timeout', () => {
    it('should timeout slow calls when configured', async () => {
      const breakerWithTimeout = new CircuitBreaker({
        name: 'test-timeout',
        failureThreshold: 3,
        resetTimeout: 100,
        callTimeout: 50, // 50ms timeout
      });

      await expect(
        breakerWithTimeout.execute(async () => {
          await new Promise((resolve) => setTimeout(resolve, 100));
          return 'slow';
        })
      ).rejects.toThrow('timed out');
    });
  });
});

describe('CircuitBreakerRegistry', () => {
  beforeEach(() => {
    circuitBreakerRegistry.resetAll();
  });

  it('should create new breaker if not exists', () => {
    const breaker = circuitBreakerRegistry.getOrCreate({
      name: 'new-breaker',
      failureThreshold: 5,
    });

    expect(breaker).toBeInstanceOf(CircuitBreaker);
  });

  it('should return existing breaker', () => {
    const breaker1 = circuitBreakerRegistry.getOrCreate({
      name: 'same-breaker',
      failureThreshold: 5,
    });

    const breaker2 = circuitBreakerRegistry.getOrCreate({
      name: 'same-breaker',
      failureThreshold: 10, // Different config, but same name
    });

    expect(breaker1).toBe(breaker2);
  });

  it('should get all stats', async () => {
    const breaker1 = circuitBreakerRegistry.getOrCreate({
      name: 'breaker-1',
      failureThreshold: 5,
    });
    const breaker2 = circuitBreakerRegistry.getOrCreate({
      name: 'breaker-2',
      failureThreshold: 5,
    });

    await breaker1.execute(async () => 'ok');
    await breaker2.execute(async () => 'ok');

    const stats = circuitBreakerRegistry.getAllStats();
    expect(stats['breaker-1']).toBeDefined();
    expect(stats['breaker-2']).toBeDefined();
    expect(stats['breaker-1'].totalCalls).toBe(1);
    expect(stats['breaker-2'].totalCalls).toBe(1);
  });
});

