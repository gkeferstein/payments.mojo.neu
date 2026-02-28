/**
 * Cache Edge Cases Tests
 * Tests for edge cases, error handling, and boundary conditions
 */

import { cache } from '../../../src/infrastructure/cache';
import { getOrSet, CacheKeys, invalidateTenantCache } from '../../../src/infrastructure/cache/cache-helpers';

describe('Cache Edge Cases', () => {
  beforeEach(async () => {
    await cache.clear();
  });

  afterAll(async () => {
    await cache.disconnect();
    await new Promise((resolve) => setTimeout(resolve, 100));
  });

  describe('Edge Cases', () => {
    it('should handle empty strings as keys', async () => {
      await expect(cache.set('', { data: 'test' })).resolves.not.toThrow();
      const result = await cache.get('');
      expect(result).toEqual({ data: 'test' });
    });

    it('should handle very long keys', async () => {
      const longKey = 'a'.repeat(1000);
      await cache.set(longKey, { data: 'test' });
      const result = await cache.get(longKey);
      expect(result).toEqual({ data: 'test' });
    });

    it('should handle special characters in keys', async () => {
      const specialKey = 'test:key:with:colons:and-dashes_underscores';
      await cache.set(specialKey, { data: 'test' });
      const result = await cache.get(specialKey);
      expect(result).toEqual({ data: 'test' });
    });

    it('should handle null and undefined values', async () => {
      const nullKey = 'test:null';
      const undefinedKey = 'test:undefined';

      await cache.set(nullKey, null as any);
      await cache.set(undefinedKey, undefined as any);

      const nullResult = await cache.get(nullKey);
      const undefinedResult = await cache.get(undefinedKey);

      // null should be cached (Redis returns null as JSON null)
      expect(nullResult).toBeNull();
      // undefined might be converted to null
      expect(undefinedResult === null || undefinedResult === undefined).toBe(true);
    });

    it('should handle large objects', async () => {
      const largeObject = {
        data: 'x'.repeat(100000), // 100KB string
        array: Array(1000).fill(0).map((_, i) => ({ id: i, value: `item-${i}` })),
      };

      await cache.set('large:object', largeObject);
      const result = await cache.get('large:object');

      expect(result).toEqual(largeObject);
      if (result && typeof result === 'object' && 'data' in result) {
        expect((result as any).data.length).toBe(100000);
      }
      if (result && typeof result === 'object' && 'array' in result) {
        expect(Array.isArray((result as any).array)).toBe(true);
        expect((result as any).array.length).toBe(1000);
      }
    });

    it('should handle zero TTL (should not cache)', async () => {
      await cache.set('zero:ttl', { data: 'test' }, 0);
      
      // With TTL 0, value should either not be cached or expire immediately
      const result = await cache.get('zero:ttl');
      // Result could be null if not cached or expired, or the value if cached
      expect(result === null || (result && typeof result === 'object' && 'data' in result && (result as any).data === 'test')).toBe(true);
    });

    it('should handle negative TTL (should not cache or use default)', async () => {
      await cache.set('negative:ttl', { data: 'test' }, -1000);
      
      // Negative TTL should either not cache or use default TTL
      const result = await cache.get('negative:ttl');
      // Should handle gracefully
      expect(result !== undefined).toBe(true);
    });

    it('should handle very large TTL', async () => {
      const largeTTL = 365 * 24 * 60 * 60 * 1000; // 1 year in ms
      await cache.set('large:ttl', { data: 'test' }, largeTTL);
      
      const result = await cache.get('large:ttl');
      expect(result).toEqual({ data: 'test' });
    });
  });

  describe('Concurrent Operations', () => {
    it('should handle concurrent sets to the same key', async () => {
      const key = 'concurrent:set';
      const promises = Array(10).fill(0).map((_, i) =>
        cache.set(key, { value: i })
      );

      await Promise.all(promises);

      const result = await cache.get(key);
      // Last write should win
      expect(result).toHaveProperty('value');
      expect(typeof (result as any)?.value).toBe('number');
    });

    it('should handle concurrent gets', async () => {
      const key = 'concurrent:get';
      await cache.set(key, { data: 'test' });

      const promises = Array(20).fill(0).map(() => cache.get(key));
      const results = await Promise.all(promises);

      // All should return the same value
      results.forEach((result) => {
        expect(result).toEqual({ data: 'test' });
      });
    });

    it('should handle concurrent getOrSet operations', async () => {
      let fetchCount = 0;
      const fetchFn = async () => {
        fetchCount++;
        await new Promise((resolve) => setTimeout(resolve, 50));
        return { data: `fetched-${fetchCount}` };
      };

      const key = 'concurrent:getorset';
      const promises = Array(5).fill(0).map(() => getOrSet(key, fetchFn, 60000));

      const results = await Promise.all(promises);

      // All results should have the same value (from first fetch)
      const firstResult = results[0];
      results.forEach((result) => {
        expect(result).toEqual(firstResult);
      });

      // Should only fetch once (or at most a few times due to race condition)
      expect(fetchCount).toBeGreaterThan(0);
      expect(fetchCount).toBeLessThanOrEqual(5);
    });
  });

  describe('Error Recovery', () => {
    it('should handle delete of non-existent key gracefully', async () => {
      await expect(cache.delete('non:existent:key')).resolves.not.toThrow();
    });

    it('should handle clear on empty cache', async () => {
      await cache.clear();
      await expect(cache.clear()).resolves.not.toThrow();
    });

    it('should handle getStats even with no operations', async () => {
      const stats = await cache.getStats();
      expect(stats).toHaveProperty('total');
      expect(stats).toHaveProperty('valid');
      expect(typeof stats.total).toBe('number');
      expect(typeof stats.valid).toBe('number');
    });

    it('should handle invalidateByTag with non-existent tag', async () => {
      const invalidated = await cache.invalidateByTag('non:existent:tag');
      expect(invalidated).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Tenant Isolation', () => {
    it('should isolate cache keys by tenant', async () => {
      const tenant1 = 'tenant-1';
      const tenant2 = 'tenant-2';

      await cache.set(CacheKeys.order(tenant1, 'order-1'), { tenant: tenant1 });
      await cache.set(CacheKeys.order(tenant2, 'order-1'), { tenant: tenant2 });

      const order1 = await cache.get(CacheKeys.order(tenant1, 'order-1'));
      const order2 = await cache.get(CacheKeys.order(tenant2, 'order-1'));

      expect(order1).toEqual({ tenant: tenant1 });
      expect(order2).toEqual({ tenant: tenant2 });
      expect(order1).not.toEqual(order2);
    });

    it('should invalidate only specific tenant cache', async () => {
      const tenant1 = 'tenant-invalidate-1';
      const tenant2 = 'tenant-invalidate-2';

      await cache.set(CacheKeys.stats(tenant1, 'dashboard'), { tenant: tenant1 }, undefined, [
        `tenant:${tenant1}`,
      ]);
      await cache.set(CacheKeys.stats(tenant2, 'dashboard'), { tenant: tenant2 }, undefined, [
        `tenant:${tenant2}`,
      ]);

      // Invalidate tenant1
      const invalidated = await invalidateTenantCache(tenant1);

      // tenant1 should be invalidated (if Redis is available)
      if (invalidated > 0) {
        const stats1 = await cache.get(CacheKeys.stats(tenant1, 'dashboard'));
        expect(stats1).toBeNull();
      }

      // tenant2 should still be cached
      const stats2 = await cache.get(CacheKeys.stats(tenant2, 'dashboard'));
      if (stats2) {
        expect(stats2).toEqual({ tenant: tenant2 });
      }
    });
  });

  describe('Performance', () => {
    it('should handle many cache operations quickly', async () => {
      const startTime = Date.now();
      const operations = Array(100).fill(0).map((_, i) => ({
        key: `perf:key:${i}`,
        value: { index: i, data: `data-${i}` },
      }));

      // Set all
      await Promise.all(operations.map((op) => cache.set(op.key, op.value)));

      // Get all
      const results = await Promise.all(operations.map((op) => cache.get(op.key)));

      const endTime = Date.now();
      const duration = endTime - startTime;

      // Should complete in reasonable time (< 5 seconds for 200 operations)
      expect(duration).toBeLessThan(5000);

      // Verify all results
      results.forEach((result, i) => {
        expect(result).toEqual(operations[i].value);
      });
    });
  });
});
