/**
 * Rate Limiting Middleware
 * Prevents abuse by limiting the number of requests per time window
 *
 * Key generation: For authenticated requests, uses a hash of the full
 * Bearer token to create unique per-user rate limit buckets.
 */

import rateLimit from 'express-rate-limit';
import crypto from 'crypto';

/**
 * Generate a stable, unique key from a Bearer token.
 * Hashes the full token to avoid collisions (JWT headers are identical across users).
 */
function getAuthKey(authHeader: string): string {
  const token = authHeader.substring(7); // strip "Bearer "
  return 'auth_' + crypto.createHash('sha256').update(token).digest('hex').substring(0, 24);
}

/**
 * Shared key generator for rate limiters.
 * Uses auth token hash for authenticated requests, IP for unauthenticated.
 */
function rateLimitKeyGenerator(req: any): string {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return getAuthKey(authHeader);
  }
  const forwarded = req.headers['x-forwarded-for'];
  const ip = forwarded
    ? (Array.isArray(forwarded) ? forwarded[0] : forwarded.split(',')[0].trim())
    : (req.socket?.remoteAddress || 'unknown');
  return getRateLimitKey(ip);
}

/**
 * Helper function to check if an IP is IPv6
 */
function isIPv6(ip: string | undefined): boolean {
  if (!ip) return false;
  // Remove IPv6 prefix if present (e.g., "::ffff:" for IPv4-mapped IPv6)
  if (ip.startsWith('::ffff:')) {
    return false; // IPv4-mapped IPv6 should be treated as IPv4
  }
  // Check if it's a pure IPv6 address (contains colons but no dots)
  return ip.includes(':') && !ip.includes('.');
}

/**
 * Helper function to get a rate limit key from IP address
 * For IPv6, we hash the address to avoid ERR_ERL_KEY_GEN_IPV6 error
 * For IPv4, we return the address as-is (express-rate-limit handles it)
 */
function getRateLimitKey(ip: string | undefined): string {
  if (!ip) {
    return 'unknown';
  }

  // Remove IPv6 prefix if present (e.g., "::ffff:" for IPv4-mapped IPv6)
  // This converts IPv4-mapped IPv6 addresses back to IPv4
  if (ip.startsWith('::ffff:')) {
    return ip.substring(7);
  }

  // For pure IPv6 addresses, hash them to avoid IPv6 detection
  // This prevents express-rate-limit from complaining about IPv6
  if (isIPv6(ip)) {
    // Create a consistent hash of the IPv6 address
    // Use a prefix that doesn't look like an IP address
    const hash = crypto.createHash('sha256').update(ip).digest('hex').substring(0, 16);
    return `rl_${hash}`;
  }

  // For IPv4 addresses, return as-is
  return ip;
}

/**
 * Standard rate limiter for API endpoints
 * Default: 100 requests per 15 minutes
 */
export const apiRateLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10),
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10),
  message: {
    success: false,
    error: {
      message: 'Too many requests, please try again later',
      code: 'RATE_LIMIT_EXCEEDED',
    },
  },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: rateLimitKeyGenerator,
});

/**
 * Strict rate limiter for sensitive endpoints
 * Default: 20 requests per 15 minutes
 */
export const strictRateLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10),
  max: 20,
  message: {
    success: false,
    error: {
      message: 'Too many requests, please try again later',
      code: 'RATE_LIMIT_EXCEEDED',
    },
  },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: rateLimitKeyGenerator,
});
