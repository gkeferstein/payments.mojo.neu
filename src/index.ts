/**
 * Order Hub - Main Entry Point
 * Universal Commerce HUB for MOJO Institut
 */

import express from 'express';
import http from 'http';
import helmet from 'helmet';
import cors from 'cors';
// Compression for response optimization (70-90% smaller responses)
// Optional import - falls nicht installiert, wird es übersprungen
let compression: any;
try {
  compression = require('compression');
} catch {
  compression = null;
}
import { logger } from './infrastructure/logging/logger';
import {
  validateSecrets,
  validateDatabaseConfig,
} from './infrastructure/config/security.validation';
import { recordRequestMetrics } from './infrastructure/monitoring/metrics';
import apiV1Router from './api/v1';
import internalApiRouter from './api/internal';
import { metrics } from './infrastructure/monitoring/metrics';
import { startAllJobs, stopAllJobs, getJobsStatus } from './jobs';
import { AuditLogService } from './infrastructure/audit/audit-log.service';
import { errorHandler, notFoundHandler } from './api/middleware';
import { authenticate } from './api/middleware';
import { circuitBreakerRegistry } from './utils/circuit-breaker';
import { loadEnv } from './utils/env';
import { sanitizeData } from './utils/security';
import { closeConnection } from './infrastructure/database/connection';
import { isSentryActive, captureException, captureMessage } from './infrastructure/monitoring/sentry.service';

// Load environment variables (.env.local overrides .env)
loadEnv({ silent: process.env.NODE_ENV === 'production' });

// ============================================
// UNHANDLED ERROR HANDLERS (CRITICAL FOR ERROR RATE < 0.0001%)
// ============================================

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason: any, promise: Promise<any>) => {
  const errorMessage = reason instanceof Error ? reason.message : String(reason);
  const errorStack = reason instanceof Error ? reason.stack : undefined;

  logger.error('Unhandled Promise Rejection', {
    reason: errorMessage,
    stack: errorStack,
    promise: promise.toString(),
  });

  // In production, log and continue (don't crash immediately)
  // But monitor these closely - they indicate serious problems
  if (process.env.NODE_ENV === 'production') {
    // Send to Sentry for monitoring
    if (isSentryActive()) {
      if (reason instanceof Error) {
        captureException(reason, {
          context: 'unhandledRejection',
        });
      } else {
        captureMessage(`Unhandled Promise Rejection: ${errorMessage}`, 'error', {
          reason: errorMessage,
          promise: promise.toString(),
        });
      }
    }

    // Increment error metric
    metrics.increment('unhandled_rejections', {
      environment: process.env.NODE_ENV || 'unknown',
    });
  } else {
    // In development, crash to surface issues immediately
    logger.error('Crashing in development due to unhandled promise rejection');
    process.exit(1);
  }
});

// Handle uncaught exceptions (always critical - these indicate serious problems)
process.on('uncaughtException', (error: Error) => {
  logger.error('Uncaught Exception (CRITICAL)', {
    error: error.message,
    stack: error.stack,
    name: error.name,
  });

  // Always send to Sentry
  if (isSentryActive()) {
    captureException(error, {
      context: 'uncaughtException',
      critical: true,
    });
  }

  // Increment critical error metric
  metrics.increment('uncaught_exceptions', {
    environment: process.env.NODE_ENV || 'unknown',
    name: error.name,
  });

  // Always exit on uncaught exceptions - they indicate serious problems
  // Give logger time to flush (5 seconds)
  setTimeout(() => {
    logger.error('Forcing exit due to uncaught exception');
    process.exit(1);
  }, 5000);
});

// Validate security configuration
try {
  validateSecrets();
  validateDatabaseConfig();
} catch (error: any) {
  logger.error('Security validation failed:', error);
  process.exit(1);
}

const app: express.Express = express();
const PORT = process.env.PORT || 3000;

// Trust proxy for correct IP detection behind reverse proxy (Traefik/nginx)
// Only trust the first proxy hop (Traefik) to prevent X-Forwarded-For spoofing
app.set('trust proxy', 1);

// Request timeout configuration (30 seconds default, configurable via REQUEST_TIMEOUT_MS)
const requestTimeout = parseInt(process.env.REQUEST_TIMEOUT_MS || '30000', 10);
app.use((req, res, next) => {
  // Set timeout for the request
  req.setTimeout(requestTimeout, () => {
    if (!res.headersSent) {
      logger.warn('Request timeout', {
        path: req.path,
        method: req.method,
        ip: req.ip,
        timeout: requestTimeout,
      });
      res.status(408).json({
        success: false,
        error: {
          message: 'Request timeout',
          code: 'REQUEST_TIMEOUT',
        },
      });
    }
  });
  next();
});

// Response compression (reduces bandwidth and improves response times)
// PERFORMANCE: 70-90% smaller responses = much faster transfer
// OPTIMIZED: Level 6 for better compression ratio while maintaining good CPU performance
// Only enable if compression package is available
if (compression && typeof compression === 'function') {
  app.use(compression({
    level: parseInt(process.env.COMPRESSION_LEVEL || '6', 10), // Optimized: Better compression ratio
    threshold: 1024, // Only compress responses > 1KB
    filter: (req: express.Request, res: express.Response) => {
      // Don't compress webhooks (they need raw body for signature verification)
      if (req.path.includes('/webhooks/')) {
        return false;
      }
      // Don't compress already compressed responses (images, etc.)
      if (req.headers['accept-encoding'] && !req.headers['accept-encoding'].includes('gzip')) {
        return false;
      }
      // Use compression for all other responses
      return compression.filter(req, res);
    },
  }));
  logger.info(`Response compression enabled (level ${process.env.COMPRESSION_LEVEL || '6'})`);
} else {
  logger.warn('Response compression not available - install compression package for better performance');
}

// HTTP Cache Headers Middleware
// PERFORMANCE: Browser caching reduces server load and improves response times
app.use((req, res, next) => {
  // Skip cache headers for dynamic endpoints
  if (req.path.includes('/api/v1/stats') || req.path.includes('/api/v1/dashboard')) {
    // Short cache for stats (1 minute)
    res.set('Cache-Control', 'private, max-age=60');
  } else if (req.path.includes('/api/v1/tenants') && req.method === 'GET') {
    // Longer cache for tenant data (5 minutes)
    res.set('Cache-Control', 'private, max-age=300');
  } else if (req.path.includes('/api/v1/users/me')) {
    // Short cache for user data (1 minute)
    res.set('Cache-Control', 'private, max-age=60');
  } else if (req.path.includes('/health') || req.path.includes('/metrics')) {
    // No cache for health/metrics
    res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
  } else if (req.method === 'GET' && !req.path.includes('/api/v1/')) {
    // Default: Short cache for other GET requests (30 seconds)
    res.set('Cache-Control', 'public, max-age=30');
  }
  
  // Add ETag support for better caching
  res.set('Vary', 'Accept-Encoding');
  
  next();
});

// Security middleware
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// CORS configuration - Use wildcard regex for all MOJO subdomains
// Pattern allows: mojo-institut.de, kontakte.mojo-institut.de, dev.kontakte.mojo-institut.de, etc.
const allowedOriginPattern =
  /^https:\/\/([a-z0-9-]+\.)*mojo-institut\.de$|^http:\/\/localhost:\d+$/;

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps, curl, or same-origin)
      if (!origin) {
        return callback(null, true);
      }
      if (allowedOriginPattern.test(origin)) {
        return callback(null, true);
      }
      // Log rejected origins for debugging
      logger.warn('CORS rejected origin', { origin });
      return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Tenant-Id',
      'X-API-Key',
      'X-Request-ID',
      'Idempotency-Key',
      'X-Admin-Token',
      'X-Tenant-Slug',
    ],
    exposedHeaders: ['X-Request-ID'],
    preflightContinue: false,
    optionsSuccessStatus: 204,
    maxAge: 86400, // OPTIMIZATION: Cache preflight requests for 24 hours (reduces OPTIONS requests)
  })
);

// Body parsing middleware
// For Stripe webhooks, we need to preserve the raw body for signature verification
// Security: Limit webhook body size to 1MB (Stripe webhooks are typically small)
app.use('/api/v1/webhooks/stripe', express.raw({ type: 'application/json', limit: '1mb' }));
app.use(
  express.json({
    limit: '1mb', // Security: Prevent DoS attacks via large payloads
    verify: (req: any, _res, buf) => {
      // Store raw body for webhook signature verification
      if (req.originalUrl.includes('/webhooks/')) {
        req.rawBody = buf.toString();
      }
    },
  })
);
app.use(express.urlencoded({ extended: true, limit: '1mb' })); // Security: Limit URL-encoded payloads

// Request metrics middleware (before logging)
app.use(recordRequestMetrics);

// Prometheus metrics middleware (if enabled) - loaded asynchronously
if (process.env.ENABLE_PROMETHEUS === 'true') {
  import('./infrastructure/monitoring/prometheus-middleware')
    .then(({ recordPrometheusMetrics }) => {
      app.use(recordPrometheusMetrics);
      logger.info('Prometheus metrics middleware enabled');
    })
    .catch((error: any) => {
      logger.warn('Prometheus metrics not available', { error: error.message });
    });
}

// Request logging middleware (structured)
app.use((req, res, next) => {
  const start = Date.now();

  // Capture request body for POST/PUT/PATCH requests (sanitized to prevent PII/secret leakage)
  const requestBody =
    req.method !== 'GET' && req.method !== 'DELETE' && req.body
      ? JSON.stringify(sanitizeData(req.body)).substring(0, 1000)
      : undefined;

  res.on('finish', () => {
    const duration = Date.now() - start;

    // Build log data
    const logData: any = {
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      duration: `${duration}ms`,
      ip: req.ip || req.socket.remoteAddress,
      userAgent: req.get('user-agent'),
    };

    // Add Idempotency-Key if present
    const idempotencyKey = req.headers['idempotency-key'] as string;
    if (idempotencyKey) {
      logData.idempotencyKey = idempotencyKey.substring(0, 50) + '...'; // Only log first 50 chars for security
    }

    // Add API Key info if authenticated (hash only, not the full key)
    if ((req as any).apiKeyInfo) {
      logData.apiKeyId = (req as any).apiKeyInfo.id;
      logData.apiKeyName = (req as any).apiKeyInfo.name || 'unnamed';
    }

    // Add request body for POST/PUT/PATCH (limited size)
    if (requestBody) {
      logData.requestBody = requestBody;
    }

    // Use appropriate log level based on status code
    if (res.statusCode >= 500) {
      logger.error('HTTP Request', logData);
    } else if (res.statusCode >= 400) {
      logger.warn('HTTP Request', logData);
    } else {
      logger.info('HTTP Request', logData);
    }
  });
  next();
});

// Mount API routes
app.use('/api/v1', apiV1Router);

// Internal API routes (service-to-service, requires SERVICE_API_KEY)
app.use('/api/internal', internalApiRouter);

// Metrics endpoint (for monitoring) - supports both JSON and Prometheus format
app.get('/metrics', authenticate, async (req, res) => {
  const format = req.query.format as string | undefined;
  
  // Prometheus format
  if (format === 'prometheus') {
    try {
      const { getMetrics } = await import('./infrastructure/monitoring/prometheus');
      const prometheusMetrics = await getMetrics();
      res.setHeader('Content-Type', 'text/plain; version=0.0.4');
      res.status(200).send(prometheusMetrics);
      return;
    } catch (error: any) {
      logger.warn('Prometheus metrics not available', { error: error.message });
      // Fall through to JSON format
    }
  }
  
  // Default: JSON format
  const { queryPerformanceMonitor } = await import('./infrastructure/monitoring/query-performance');
  const { getPoolStatus } = await import('./infrastructure/database/connection');
  
  res.status(200).json({
    success: true,
    data: {
      http: metrics.getSummary(),
      database: {
        pool: getPoolStatus(),
        queries: queryPerformanceMonitor.getStats(),
        slowQueries: queryPerformanceMonitor.getSlowQueries(10),
      },
      system: {
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        cpu: process.cpuUsage(),
      },
    },
  });
});

// Jobs status endpoint - requires authentication
app.get('/jobs/status', authenticate, (_req, res) => {
  res.status(200).json({
    success: true,
    data: getJobsStatus(),
  });
});

// Circuit breaker status endpoint (for monitoring) - requires authentication
app.get('/circuit-breakers', authenticate, (_req, res) => {
  const stats = circuitBreakerRegistry.getAllStats();
  const allClosed = Object.values(stats).every(s => s.state === 'CLOSED');
  
  res.status(allClosed ? 200 : 503).json({
    success: true,
    status: allClosed ? 'healthy' : 'degraded',
    data: stats,
  });
});


// Public health check — minimal response for load balancers, uptime monitors, k8s probes
app.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'payments-mojo',
    timestamp: new Date().toISOString(),
  });
});

// Detailed health check — requires platform admin auth (memory, DB pool, query metrics, cache)
app.get('/health/detailed', async (req, res) => {
  // Gate behind SERVICE_API_KEY or platform admin JWT
  const authHeader = req.headers.authorization;
  const serviceApiKey = process.env.SERVICE_API_KEY;
  const isPlatformAdmin = (req as any).isPlatformAdmin === true;
  const isServiceKey = serviceApiKey && authHeader === `Bearer ${serviceApiKey}`;

  if (!isPlatformAdmin && !isServiceKey) {
    res.status(401).json({ error: 'Unauthorized — platform admin or service key required' });
    return;
  }

  const startTime = Date.now();
  const health: any = {
    status: 'ok',
    service: 'payments-mojo',
    version: process.env.npm_package_version || '0.4.0',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development',
    memory: process.memoryUsage(),
    checks: {},
    metrics: {},
  };

  let healthCheckSuccess = true;
  let healthCheckError: string | undefined;

  // Check database connection
  try {
    const dbModule = await import('./infrastructure/database/connection').catch(() => null);
    if (dbModule && (dbModule as any).db) {
      const dbCheckStart = Date.now();
      try {
        const db = (dbModule as any).db;
        if (db && typeof db.raw === 'function') {
          await db.raw('SELECT 1');
          health.checks.database = {
            status: 'ok',
            responseTime: Date.now() - dbCheckStart,
          };
        } else {
          health.checks.database = { status: 'skipped', message: 'Database method not found' };
        }
      } catch (dbError: any) {
        healthCheckSuccess = false;
        healthCheckError = dbError.message || 'Database check failed';
        health.checks.database = {
          status: 'error',
          error: healthCheckError,
          responseTime: Date.now() - dbCheckStart,
        };
      }
    } else {
      health.checks.database = { status: 'skipped', message: 'Database module not available' };
    }
  } catch (error: any) {
    health.checks.database = { status: 'skipped', message: error.message };
  }

  // Add performance metrics
  try {
    const { queryPerformanceMonitor } = await import('./infrastructure/monitoring/query-performance');
    const { getPoolStatus } = await import('./infrastructure/database/connection');
    const { cache } = await import('./infrastructure/cache');

    const cacheHealthy = await cache.isHealthy();
    const cacheStats = await cache.getStats();

    health.metrics = {
      database: {
        pool: getPoolStatus(),
        queries: queryPerformanceMonitor.getStats(),
      },
      http: {
        requests: metrics.getSummary()['http_requests_total'] || {},
        errors: metrics.getSummary()['http_errors_total'] || {},
      },
      cache: { healthy: cacheHealthy, stats: cacheStats },
    };
  } catch (error: any) {
    health.metrics = { error: 'Metrics unavailable' };
  }

  const responseTime = Date.now() - startTime;
  health.responseTime = responseTime;

  // Record health check for uptime monitoring
  try {
    const { recordHealthCheck } = await import('./infrastructure/monitoring/uptime');
    recordHealthCheck(healthCheckSuccess, responseTime, healthCheckError);
  } catch {
    // Uptime monitoring not available
  }

  // Add uptime and error rate metrics
  try {
    const { getUptimeMetrics } = await import('./infrastructure/monitoring/uptime');
    const { getErrorRateMetrics } = await import('./infrastructure/monitoring/metrics');
    health.uptimeMetrics = getUptimeMetrics();
    health.errorRateMetrics = getErrorRateMetrics();
  } catch {
    // Metrics not available
  }

  const statusCode = health.status === 'ok' ? 200 : 503;
  res.status(statusCode).json(health);
});

// 404 handler - must be after all routes
app.use(notFoundHandler);

// Global error handler - must be last middleware
// Handles AppError, ZodError, Stripe errors, DB constraint violations, etc.
app.use(errorHandler);

// Start server only if not in test environment
// In tests, we don't want the server to start automatically
if (process.env.NODE_ENV !== 'test' && !process.env.JEST_WORKER_ID) {
  // Store server instance for graceful shutdown
  let server: http.Server | null = null;
  let isShuttingDown = false;

  // Graceful shutdown function with timeout
  const shutdown = async (signal: string): Promise<void> => {
    if (isShuttingDown) {
      logger.warn(`${signal} received again, forcing exit...`);
      process.exit(1);
      return;
    }

    isShuttingDown = true;
    logger.info(`${signal} received, shutting down gracefully...`);

    // Set shutdown flag to reject new connections
    app.use((_req, res, next) => {
      if (isShuttingDown) {
        res.status(503).json({
          success: false,
          error: {
            message: 'Server is shutting down',
            code: 'SHUTTING_DOWN',
          },
        });
        return;
      }
      next();
    });

    // Force shutdown after timeout (30 seconds)
    const shutdownTimeout = setTimeout(() => {
      logger.error('Forced shutdown after timeout (30s)');
      process.exit(1);
    }, 30000);

    try {
      // Stop accepting new connections
      if (server) {
        server.close(() => {
          logger.info('HTTP server closed');
        });

        // Close idle connections immediately
        server.closeAllConnections?.();
      }

      // Stop scheduled jobs
      stopAllJobs();

      // Stop audit log queue flush
      AuditLogService.stopQueueFlush();

      // Flush audit log queue with timeout (10 seconds)
      const flushPromise = AuditLogService.flushQueue();
      const flushTimeout = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('Audit log flush timeout')), 10000);
      });

      try {
        const result = await Promise.race([flushPromise, flushTimeout]);
        if (result && typeof result === 'object' && 'remaining' in result) {
          const remaining = (result as { remaining: number }).remaining;
          if (remaining > 0) {
            logger.warn('Audit log entries remaining in queue on shutdown', result);
          }
        }
      } catch (error: any) {
        logger.warn('Audit log flush timeout or error', {
          error: error.message,
        });
      }

      // Close database connection pool (CRITICAL)
      try {
        await closeConnection();
        logger.info('Database connection pool closed');
      } catch (error: any) {
        logger.error('Error closing database connection', {
          error: error.message,
          stack: error.stack,
        });
        // Don't fail shutdown if DB close fails, but log it
      }

      // Close cache connection (if Redis)
      try {
        const { cache } = await import('./infrastructure/cache');
        // Check if cache has close method (only RedisCache has it)
        if (cache && 'close' in cache && typeof (cache as any).close === 'function') {
          await (cache as any).close();
          logger.info('Cache connection closed');
        }
      } catch (error: any) {
        // Cache close is optional - log but don't fail
        logger.debug('Cache close not available or failed', {
          error: error.message,
        });
      }

      clearTimeout(shutdownTimeout);
      logger.info('Graceful shutdown complete');
      process.exit(0);
    } catch (error: any) {
      clearTimeout(shutdownTimeout);
      logger.error('Error during shutdown', {
        error: error.message,
        stack: error.stack,
      });
      process.exit(1);
    }
  };

  // Start server
  server = app.listen(PORT, () => {
    logger.info('Order Hub started', {
      port: PORT,
      environment: process.env.NODE_ENV || 'development',
      healthCheck: `http://localhost:${PORT}/health`,
    });

    // Start scheduled jobs
    startAllJobs();

    // Initialize audit log queue flush (DSGVO/GoBD compliance)
    AuditLogService.initializeQueueFlush();

    // Start error rate and uptime monitoring (check every 30 seconds)
    if (process.env.NODE_ENV === 'production') {
      const monitoringInterval = setInterval(async () => {
        try {
          // Check error rate threshold
          const { checkErrorRateThreshold } = await import('./infrastructure/monitoring/metrics');
          await checkErrorRateThreshold();

          // Check uptime threshold
          const { checkUptimeThreshold } = await import('./infrastructure/monitoring/uptime');
          await checkUptimeThreshold();
        } catch (error: any) {
          logger.warn('Monitoring check failed', { error: error.message });
        }
      }, 30000); // Every 30 seconds

      // Clear interval on shutdown
      process.on('SIGTERM', () => clearInterval(monitoringInterval));
      process.on('SIGINT', () => clearInterval(monitoringInterval));
    }
  });

  // Graceful shutdown handlers
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

export default app;
