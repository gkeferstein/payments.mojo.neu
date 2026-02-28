/**
 * Cache Interface
 * Defines the contract for all cache implementations (Redis, in-memory, etc.)
 */

export interface CacheStats {
  total: number;
  valid: number;
  expired: number;
  hitRate?: number;
  missRate?: number;
  evictionRate?: number;
}

export interface CacheEntry<T> {
  value: T;
  expiresAt: number;
  tags?: string[];
}

/**
 * Cache interface for multi-tier cache implementations
 */
export interface ICache {
  /**
   * Get value from cache
   * @param key Cache key
   * @returns Cached value or null if not found/expired
   */
  get<T>(key: string): Promise<T | null>;

  /**
   * Set value in cache
   * @param key Cache key
   * @param value Value to cache
   * @param ttl Time to live in milliseconds (optional, uses default if not provided)
   * @param tags Optional tags for invalidation
   */
  set<T>(key: string, value: T, ttl?: number, tags?: string[]): Promise<void>;

  /**
   * Delete a specific key from cache
   * @param key Cache key to delete
   */
  delete(key: string): Promise<void>;

  /**
   * Delete multiple keys matching a pattern
   * @param pattern Pattern to match (e.g., 'tenant:123:*')
   */
  deleteByPattern(pattern: string): Promise<number>;

  /**
   * Invalidate all cache entries with a specific tag
   * @param tag Tag to invalidate (e.g., 'tenant:123')
   * @returns Number of keys invalidated
   */
  invalidateByTag(tag: string): Promise<number>;

  /**
   * Invalidate multiple tags at once
   * @param tags Array of tags to invalidate
   * @returns Total number of keys invalidated
   */
  invalidateByTags(tags: string[]): Promise<number>;

  /**
   * Clear all cache entries
   */
  clear(): Promise<void>;

  /**
   * Get cache statistics (hits, misses, evictions, etc.)
   */
  getStats(): Promise<CacheStats>;

  /**
   * Check if cache is healthy/available
   */
  isHealthy(): Promise<boolean>;
}
