/**
 * Monitoring Controller
 * Provides detailed monitoring and performance data
 */

import { Request, Response } from 'express';
import { metrics } from '../../../infrastructure/monitoring/metrics';
import { queryPerformanceMonitor } from '../../../infrastructure/monitoring/query-performance';
import { getPoolStatus } from '../../../infrastructure/database/connection';
import { logger } from '../../../infrastructure/logging/logger';
import { cache } from '../../../infrastructure/cache';
import { isSentryActive } from '../../../infrastructure/monitoring/sentry.service';
import { ConfigService } from '../../../infrastructure/config';
import { sentryApiService } from '../../../infrastructure/monitoring/sentry-api.service';
import { resendApiService } from '../../../infrastructure/notifications/resend-api.service';

export class MonitoringController {
  /**
   * GET /api/v1/monitoring/performance
   * Get detailed performance metrics
   */
  async getPerformanceMetrics(req: Request, res: Response): Promise<void> {
    try {
      const { slowQueries: slowQueriesLimit = 20 } = req.query;

      const httpMetrics = metrics.getSummary();
      const queryStats = queryPerformanceMonitor.getStats();
      const slowQueries = queryPerformanceMonitor.getSlowQueries(
        parseInt(slowQueriesLimit as string, 10) || 20
      );
      const poolStatus = getPoolStatus();
      const cacheStats = await cache.getStats();
      const cacheHealthy = await cache.isHealthy();

      res.status(200).json({
        success: true,
        data: {
          http: {
            requests: httpMetrics['http_requests_total'] || {},
            errors: httpMetrics['http_errors_total'] || {},
            responseTimes: httpMetrics['http_request_duration_ms'] || {},
          },
          database: {
            pool: poolStatus,
            queries: queryStats,
            slowQueries: slowQueries.map((q) => ({
              sql: q.sql.substring(0, 200), // Limit SQL length
              duration: q.duration,
              timestamp: q.timestamp,
              error: q.error,
            })),
          },
          cache: {
            healthy: cacheHealthy,
            stats: cacheStats,
          },
          system: {
            uptime: process.uptime(),
            memory: process.memoryUsage(),
            cpu: process.cpuUsage(),
          },
        },
      });
    } catch (error: any) {
      logger.error('Error getting performance metrics', { error: error.message });
      res.status(500).json({
        success: false,
        error: { message: 'Failed to get performance metrics', code: 'INTERNAL_ERROR' },
      });
    }
  }

  /**
   * GET /api/v1/monitoring/queries
   * Get recent database queries
   */
  async getRecentQueries(req: Request, res: Response): Promise<void> {
    try {
      const { limit = 50 } = req.query;
      const queries = queryPerformanceMonitor.getRecentQueries(
        parseInt(limit as string, 10) || 50
      );

      res.status(200).json({
        success: true,
        data: queries.map((q) => ({
          sql: q.sql.substring(0, 500), // Limit SQL length
          duration: q.duration,
          timestamp: q.timestamp,
          error: q.error,
        })),
      });
    } catch (error: any) {
      logger.error('Error getting recent queries', { error: error.message });
      res.status(500).json({
        success: false,
        error: { message: 'Failed to get recent queries', code: 'INTERNAL_ERROR' },
      });
    }
  }

  /**
   * GET /api/v1/monitoring/slow-queries
   * Get slow queries
   */
  async getSlowQueries(req: Request, res: Response): Promise<void> {
    try {
      const { limit = 20 } = req.query;
      const slowQueries = queryPerformanceMonitor.getSlowQueries(
        parseInt(limit as string, 10) || 20
      );

      res.status(200).json({
        success: true,
        data: slowQueries.map((q) => ({
          sql: q.sql.substring(0, 500), // Limit SQL length
          duration: q.duration,
          timestamp: q.timestamp,
          error: q.error,
        })),
      });
    } catch (error: any) {
      logger.error('Error getting slow queries', { error: error.message });
      res.status(500).json({
        success: false,
        error: { message: 'Failed to get slow queries', code: 'INTERNAL_ERROR' },
      });
    }
  }

  /**
   * POST /api/v1/monitoring/reset
   * Reset monitoring statistics (admin only)
   */
  async resetMetrics(req: Request, res: Response): Promise<void> {
    try {
      metrics.clear();
      queryPerformanceMonitor.reset();

      logger.info('Monitoring metrics reset', {
        resetBy: (req as any).apiKeyInfo?.name || 'unknown',
      });

      res.status(200).json({
        success: true,
        message: 'Monitoring metrics reset successfully',
      });
    } catch (error: any) {
      logger.error('Error resetting metrics', { error: error.message });
      res.status(500).json({
        success: false,
        error: { message: 'Failed to reset metrics', code: 'INTERNAL_ERROR' },
      });
    }
  }

  /**
   * GET /api/v1/monitoring/sentry
   * Get Sentry status and statistics (platform admin only)
   */
  async getSentryStatus(_req: Request, res: Response): Promise<void> {
    try {
      const sentryDsn = ConfigService.getSentryDsn();
      const sentryEnvironment = ConfigService.getSentryEnvironment();
      const active = isSentryActive();

      // Try to fetch real data from Sentry API
      let stats = null;
      let recentErrors: any[] = [];

      if (sentryApiService.isConfigured() && active) {
        try {
          stats = await sentryApiService.getStats();
          recentErrors = await sentryApiService.getIssues(10);
        } catch (apiError: any) {
          logger.warn('Failed to fetch Sentry API data', {
            error: apiError.message,
          });
          // Continue with basic status if API fails
        }
      }

      res.status(200).json({
        success: true,
        data: {
          status: {
            configured: !!sentryDsn,
            environment: sentryEnvironment,
            active,
            apiConfigured: sentryApiService.isConfigured(),
          },
          stats: stats || (active ? {
            totalErrors: 0,
            errorsLast24h: 0,
            errorsLast7d: 0,
            criticalErrors: 0,
            resolvedErrors: 0,
          } : undefined),
          recentErrors: recentErrors.length > 0 ? recentErrors : (active ? [] : undefined),
        },
      });
    } catch (error: any) {
      logger.error('Error getting Sentry status', { error: error.message });
      res.status(500).json({
        success: false,
        error: { message: 'Failed to get Sentry status', code: 'INTERNAL_ERROR' },
      });
    }
  }

  /**
   * GET /api/v1/monitoring/resend
   * Get Resend status and statistics (platform admin only)
   */
  async getResendStatus(_req: Request, res: Response): Promise<void> {
    try {
      const resendApiKey = process.env.RESEND_API_KEY;
      const resendFromEmail = process.env.RESEND_FROM_EMAIL;
      const active = !!resendApiKey;

      // Try to fetch real data from Resend API
      let stats = null;
      let recentEmails: any[] = [];

      if (resendApiService.isConfigured() && active) {
        try {
          stats = await resendApiService.getStats();
          recentEmails = await resendApiService.getEmails(10);
        } catch (apiError: any) {
          logger.warn('Failed to fetch Resend API data', {
            error: apiError.message,
          });
          // Continue with basic status if API fails
        }
      }

      res.status(200).json({
        success: true,
        data: {
          status: {
            configured: !!resendApiKey,
            fromEmail: resendFromEmail,
            active,
          },
          stats: stats || (active ? {
            totalEmails: 0,
            emailsLast24h: 0,
            emailsLast7d: 0,
            delivered: 0,
            failed: 0,
            bounced: 0,
            opened: 0,
            clicked: 0,
          } : undefined),
          recentEmails: recentEmails.length > 0 ? recentEmails : (active ? [] : undefined),
        },
      });
    } catch (error: any) {
      logger.error('Error getting Resend status', { error: error.message });
      res.status(500).json({
        success: false,
        error: { message: 'Failed to get Resend status', code: 'INTERNAL_ERROR' },
      });
    }
  }
}

export const monitoringController = new MonitoringController();

