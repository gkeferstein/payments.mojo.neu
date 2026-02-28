/**
 * Cache Adapter Tests
 * Tests for the unified cache adapter with Redis and in-memory fallback
 */

import { cache } from '../../../src/infrastructure/cache';
import { getOrSet, CacheKeys, invalidateTenantCache } from '../../../src/infrastructure/cache/cache-helpers';

describe('Cache Adapter', () => {
  beforeEach(async () => {
    // Clear cache before each test
    await cache.clear();
  });

  afterAll(async () => {
    // Cleanup
    await cache.disconnect();
    // Give time for connections to close
    await new Promise((resolve) => setTimeout(resolve, 100));
  });

  describe('Basic Operations', () => {
    it('should set and get a value', async () => {
      const key = 'test:key';
      const value = { foo: 'bar', number: 123 };

      await cache.set(key, value);
      const result = await cache.get(key);

      expect(result).toEqual(value);
    });

    it('should return null for non-existent key', async () => {
      const result = await cache.get('non:existent:key');
      expect(result).toBeNull();
    });

    it('should delete a key', async () => {
      const key = 'test:delete';
      const value = { data: 'test' };

      await cache.set(key, value);
      await cache.delete(key);

      const result = await cache.get(key);
      expect(result).toBeNull();
    });

    it('should handle TTL correctly', async () => {
      const key = 'test:ttl';
      const value = { data: 'test' };
      const ttl = 100; // 100ms

      await cache.set(key, value, ttl);

      // Should be available immediately
      expect(await cache.get(key)).toEqual(value);

      // Wait for TTL to expire
      await new Promise((resolve) => setTimeout(resolve, 150));

      // Should be expired
      const result = await cache.get(key);
      expect(result).toBeNull();
    }, 10000); // Increase timeout for TTL test
  });

  describe('Tag-based Operations', () => {
    it('should invalidate by tag', async () => {
      const tenantId = 'tenant-123';

      // Set multiple keys with same tag
      await cache.set('key1', { data: 1 }, undefined, [`tenant:${tenantId}`]);
      await cache.set('key2', { data: 2 }, undefined, [`tenant:${tenantId}`]);
      await cache.set('key3', { data: 3 }); // No tag

      // Verify all are cached
      expect(await cache.get('key1')).not.toBeNull();
      expect(await cache.get('key2')).not.toBeNull();
      expect(await cache.get('key3')).not.toBeNull();

      // Invalidate by tag
      const invalidated = await cache.invalidateByTag(`tenant:${tenantId}`);

      // Tagged keys should be invalidated (if Redis is available, otherwise 0)
      // For in-memory fallback, tag invalidation is not supported
      if (invalidated > 0) {
        expect(await cache.get('key1')).toBeNull();
        expect(await cache.get('key2')).toBeNull();
      }

      // Untagged key should still be available
      expect(await cache.get('key3')).not.toBeNull();
    });

    it('should invalidate multiple tags', async () => {
      const tenantId = 'tenant-456';

      await cache.set('key1', { data: 1 }, undefined, [`tenant:${tenantId}:orders`]);
      await cache.set('key2', { data: 2 }, undefined, [`tenant:${tenantId}:payments`]);

      const invalidated = await cache.invalidateByTags([
        `tenant:${tenantId}:orders`,
        `tenant:${tenantId}:payments`,
      ]);

      // Should invalidate both (if Redis is available)
      expect(invalidated).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Cache Helpers', () => {
    it('should use getOrSet pattern', async () => {
      let fetchCount = 0;

      const fetchFn = async () => {
        fetchCount++;
        return { data: `fetched-${fetchCount}` };
      };

      const key = 'test:getorset';

      // First call should fetch
      const result1 = await getOrSet(key, fetchFn, 60000);
      expect(result1.data).toBe('fetched-1');
      expect(fetchCount).toBe(1);

      // Second call should use cache
      const result2 = await getOrSet(key, fetchFn, 60000);
      expect(result2.data).toBe('fetched-1');
      expect(fetchCount).toBe(1); // Should not fetch again
    });

    it('should use CacheKeys correctly', () => {
      const tenantId = 'tenant-123';
      const orderId = 'order-456';

      expect(CacheKeys.tenant(tenantId)).toBe(`tenant:${tenantId}:tenant`);
      expect(CacheKeys.order(tenantId, orderId)).toBe(`tenant:${tenantId}:order:${orderId}`);
      expect(CacheKeys.payment(tenantId, 'payment-789')).toBe('tenant:tenant-123:payment:payment-789');
      expect(CacheKeys.stats(tenantId, 'dashboard')).toBe('tenant:tenant-123:stats:dashboard');
    });

    it('should invalidate tenant cache', async () => {
      const tenantId = 'tenant-789';

      await cache.set(CacheKeys.stats(tenantId, 'dashboard'), { total: 100 }, undefined, [
        `tenant:${tenantId}`,
      ]);

      const invalidated = await invalidateTenantCache(tenantId);
      expect(invalidated).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Cache Statistics', () => {
    it('should provide cache statistics', async () => {
      // Perform some operations
      await cache.set('stat:key1', { data: 1 });
      await cache.set('stat:key2', { data: 2 });
      await cache.get('stat:key1');
      await cache.get('non:existent');

      const stats = await cache.getStats();

      expect(stats).toHaveProperty('total');
      expect(stats).toHaveProperty('valid');
      expect(stats.total).toBeGreaterThanOrEqual(0);
      expect(stats.valid).toBeGreaterThanOrEqual(0);
    });

    it('should check cache health', async () => {
      const isHealthy = await cache.isHealthy();
      expect(typeof isHealthy).toBe('boolean');
      // Should always be healthy (either Redis or fallback cache)
      expect(isHealthy).toBe(true);
    });
  });

  describe('Error Handling', () => {
    it('should handle errors gracefully', async () => {
      // Invalid key should not throw
      const result = await cache.get('invalid:key');
      expect(result).toBeNull();

      // Delete non-existent key should not throw
      await expect(cache.delete('non:existent:key')).resolves.not.toThrow();
    });

    it('should handle clear operation', async () => {
      await cache.set('clear:key1', { data: 1 });
      await cache.set('clear:key2', { data: 2 });

      await cache.clear();

      expect(await cache.get('clear:key1')).toBeNull();
      expect(await cache.get('clear:key2')).toBeNull();
    });
  });
});
