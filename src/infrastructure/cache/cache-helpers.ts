/**
 * Cache Helper Functions
 * Utility functions for common cache operations with tenant isolation
 */

import { cache } from './cache-adapter';

/**
 * Generate a cache key with tenant isolation
 * Format: tenant:{tenantId}:{type}:{id}
 */
export function createTenantCacheKey(
  tenantId: string,
  type: string,
  id?: string
): string {
  return id ? `tenant:${tenantId}:${type}:${id}` : `tenant:${tenantId}:${type}`;
}

/**
 * Generate tags for tenant-based invalidation
 */
export function createTenantTags(tenantId: string, types?: string[]): string[] {
  const tags = [`tenant:${tenantId}`];
  if (types) {
    types.forEach((type) => {
      tags.push(`tenant:${tenantId}:${type}`);
    });
  }
  return tags;
}

/**
 * Get cached value or fetch and cache
 * Cache-aside pattern implementation
 */
export async function getOrSet<T>(
  key: string,
  fetchFn: () => Promise<T>,
  ttl?: number,
  tags?: string[]
): Promise<T> {
  // Try to get from cache
  const cached = await cache.get<T>(key);
  if (cached !== null) {
    return cached;
  }

  // Fetch from source
  const value = await fetchFn();

  // Store in cache
  await cache.set(key, value, ttl, tags);

  return value;
}

/**
 * Invalidate all cache entries for a tenant
 */
export async function invalidateTenantCache(tenantId: string): Promise<number> {
  const tag = `tenant:${tenantId}`;
  return await cache.invalidateByTag(tag);
}

/**
 * Invalidate specific types for a tenant
 * Example: invalidateTenantType('tenant-123', ['orders', 'payments'])
 */
export async function invalidateTenantType(
  tenantId: string,
  types: string[]
): Promise<number> {
  const tags = types.map((type) => `tenant:${tenantId}:${type}`);
  return await cache.invalidateByTags(tags);
}

/**
 * Cache key generators for common entities
 */
export const CacheKeys = {
  tenant: (tenantId: string) => createTenantCacheKey(tenantId, 'tenant'),
  tenantConfig: (tenantId: string) => createTenantCacheKey(tenantId, 'config'),
  order: (tenantId: string, orderId: string) => createTenantCacheKey(tenantId, 'order', orderId),
  payment: (tenantId: string, paymentId: string) =>
    createTenantCacheKey(tenantId, 'payment', paymentId),
  product: (tenantId: string, productId: string) =>
    createTenantCacheKey(tenantId, 'product', productId),
  customer: (tenantId: string, customerId: string) =>
    createTenantCacheKey(tenantId, 'customer', customerId),
  stats: (tenantId: string, type: string) => createTenantCacheKey(tenantId, 'stats', type),
  invoice: (tenantId: string, invoiceId: string) =>
    createTenantCacheKey(tenantId, 'invoice', invoiceId),
};
