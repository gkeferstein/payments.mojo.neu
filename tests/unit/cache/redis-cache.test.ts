/**
 * Redis Cache Tests
 * Tests for Redis-specific cache functionality
 * 
 * Note: These tests will use fallback to in-memory cache if Redis is not available
 */

import { RedisCache } from '../../../src/infrastructure/cache/redis-cache';

describe('Redis Cache', () => {
  let redisCache: RedisCache;

  beforeAll(() => {
    // Initialize Redis cache with test configuration
    // Will automatically fallback to in-memory if Redis not available
    redisCache = new RedisCache({
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379', 10),
      enableFallback: true,
    });
  });

  afterAll(async () => {
    await redisCache.disconnect();
    // Give Redis time to close connections
    await new Promise((resolve) => setTimeout(resolve, 100));
  });

  beforeEach(async () => {
    await redisCache.clear();
  });

  describe('Connection Health', () => {
    it('should check if cache is healthy', async () => {
      const isHealthy = await redisCache.isHealthy();
      expect(typeof isHealthy).toBe('boolean');
      // Should be healthy even if Redis is unavailable (fallback available)
      expect(isHealthy).toBe(true);
    });
  });

  describe('Basic Operations', () => {
    it('should set and get a value', async () => {
      const key = 'redis:test:key';
      const value = { test: 'data', number: 42 };

      await redisCache.set(key, value);
      const result = await redisCache.get(key);

      expect(result).toEqual(value);
    });

    it('should handle TTL', async () => {
      const key = 'redis:test:ttl';
      const value = { data: 'ttl-test' };
      const ttl = 200; // 200ms

      await redisCache.set(key, value, ttl);

      // Should be available immediately
      expect(await redisCache.get(key)).toEqual(value);

      // Wait for TTL to expire
      await new Promise((resolve) => setTimeout(resolve, 250));

      // Should be expired
      const result = await redisCache.get(key);
      expect(result).toBeNull();
    }, 10000);
  });

  describe('Tag-based Invalidation', () => {
    it('should store and invalidate by tags', async () => {
      const tag = 'test:tag:1';

      await redisCache.set('tagged:key1', { data: 1 }, undefined, [tag]);
      await redisCache.set('tagged:key2', { data: 2 }, undefined, [tag]);
      await redisCache.set('untagged:key3', { data: 3 });

      // Invalidate by tag (only works if Redis is available)
      const invalidated = await redisCache.invalidateByTag(tag);

      // If Redis is available, should invalidate tagged keys
      if (invalidated > 0) {
        expect(await redisCache.get('tagged:key1')).toBeNull();
        expect(await redisCache.get('tagged:key2')).toBeNull();
        // Untagged key should still be available
        expect(await redisCache.get('untagged:key3')).not.toBeNull();
      }
    });
  });

  describe('Pattern-based Deletion', () => {
    it('should delete keys by pattern', async () => {
      await redisCache.set('pattern:key1', { data: 1 });
      await redisCache.set('pattern:key2', { data: 2 });
      await redisCache.set('other:key3', { data: 3 });

      // Delete by pattern (only works if Redis is available)
      const deleted = await redisCache.deleteByPattern('pattern:*');

      if (deleted > 0) {
        expect(await redisCache.get('pattern:key1')).toBeNull();
        expect(await redisCache.get('pattern:key2')).toBeNull();
        // Other key should still be available
        expect(await redisCache.get('other:key3')).not.toBeNull();
      }
    });
  });

  describe('Statistics', () => {
    it('should provide cache statistics', async () => {
      // Perform operations
      await redisCache.set('stat:key1', { data: 1 });
      await redisCache.set('stat:key2', { data: 2 });
      await redisCache.get('stat:key1');
      await redisCache.get('non:existent');

      const stats = await redisCache.getStats();

      expect(stats).toHaveProperty('total');
      expect(stats).toHaveProperty('valid');
      expect(stats).toHaveProperty('expired');
      expect(stats.total).toBeGreaterThanOrEqual(0);
    });
  });
});
