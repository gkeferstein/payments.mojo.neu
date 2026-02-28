/**
 * Cache Infrastructure
 * 
 * Provides a unified cache interface with automatic fallback:
 * - Redis (L2) if available and configured
 * - In-memory cache (L1) as fallback
 * 
 * Usage:
 * ```typescript
 * import { cache } from '@infrastructure/cache';
 * import { getOrSet, CacheKeys, invalidateTenantCache } from '@infrastructure/cache/cache-helpers';
 * 
 * // Simple get/set
 * await cache.set('key', value, 60000); // TTL: 1 minute
 * const value = await cache.get('key');
 * 
 * // Cache-aside pattern
 * const stats = await getOrSet(
 *   CacheKeys.stats('tenant-123', 'dashboard'),
 *   () => statsService.getDashboardStats(params),
 *   60000, // 1 minute TTL
 *   ['tenant:tenant-123', 'tenant:tenant-123:stats']
 * );
 * 
 * // Invalidate tenant cache
 * await invalidateTenantCache('tenant-123');
 * ```
 */

export { cache, type ICache, type CacheStats, type CacheEntry } from './cache-adapter';
export {
  getOrSet,
  createTenantCacheKey,
  createTenantTags,
  invalidateTenantCache,
  invalidateTenantType,
  CacheKeys,
} from './cache-helpers';
export { SimpleCache } from './simple-cache';
export { RedisCache } from './redis-cache';
