/**
 * API Middleware
 * Consolidated middleware exports
 */

// Unified Auth - all authentication patterns in one place
export {
  auth,
  authenticate,
  authenticateApiKey,
  authenticateServiceApiKey,
  authenticateApiKeyOrService,
  optionalAuth,
  authenticateSession,
  requirePlatformAdmin,
  type AuthOptions,
  type AuthenticatedRequest,
  type AuthRequest,
} from './unified-auth.middleware';

// Rate Limiting
export { apiRateLimiter, strictRateLimiter } from './rate-limit.middleware';

// Idempotency
export { checkIdempotency } from './idempotency.middleware';

// Error Handling
export { errorHandler, asyncHandler, notFoundHandler } from './error.middleware';
