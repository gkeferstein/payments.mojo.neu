/**
 * Uptime Monitoring
 * Tracks uptime to ensure it stays above 99.98%
 */

import { logger } from '../logging/logger';

/**
 * Health check result
 */
interface HealthCheckResult {
  timestamp: Date;
  success: boolean;
  responseTime?: number;
  error?: string;
}

/**
 * Uptime metrics
 */
interface UptimeMetrics {
  totalChecks: number;
  successfulChecks: number;
  failedChecks: number;
  uptime: number; // Percentage
  currentStreak: number; // Consecutive successful checks
  lastFailure: Date | null;
  lastSuccess: Date | null;
  windowStart: Date;
  windowEnd: Date;
}

/**
 * Uptime Tracker
 * Tracks health check history and calculates uptime
 */
class UptimeTracker {
  private checks: HealthCheckResult[] = [];
  private readonly windowSize = 1000; // Last 1000 checks
  private readonly windowDuration = 24 * 60 * 60 * 1000; // 24 hours in ms

  /**
   * Record a health check result
   */
  recordCheck(success: boolean, responseTime?: number, error?: string): void {
    const check: HealthCheckResult = {
      timestamp: new Date(),
      success,
      responseTime,
      error,
    };

    this.checks.push(check);

    // Keep only last N checks
    if (this.checks.length > this.windowSize) {
      this.checks.shift();
    }

    // Remove checks outside time window
    const cutoff = Date.now() - this.windowDuration;
    this.checks = this.checks.filter(c => c.timestamp.getTime() > cutoff);
  }

  /**
   * Get uptime metrics
   */
  getMetrics(): UptimeMetrics {
    // Remove old checks
    const cutoff = Date.now() - this.windowDuration;
    const recentChecks = this.checks.filter(c => c.timestamp.getTime() > cutoff);

    const successful = recentChecks.filter(c => c.success).length;
    const failed = recentChecks.filter(c => !c.success).length;
    const total = recentChecks.length;

    // Uptime as percentage: (successful / total) * 100
    const uptime = total > 0 ? (successful / total) * 100 : 100;

    // Calculate current streak (consecutive successful checks)
    let streak = 0;
    for (let i = recentChecks.length - 1; i >= 0; i--) {
      if (recentChecks[i].success) {
        streak++;
      } else {
        break;
      }
    }

    // Find last failure
    const lastFailure = recentChecks
      .filter(c => !c.success)
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())[0]?.timestamp || null;

    // Find last success
    const lastSuccess = recentChecks
      .filter(c => c.success)
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())[0]?.timestamp || null;

    return {
      totalChecks: total,
      successfulChecks: successful,
      failedChecks: failed,
      uptime,
      currentStreak: streak,
      lastFailure,
      lastSuccess,
      windowStart: new Date(Date.now() - this.windowDuration),
      windowEnd: new Date(),
    };
  }

  /**
   * Check if uptime meets threshold (99.98%)
   * @returns true if uptime is above threshold, false otherwise
   */
  async checkThreshold(): Promise<boolean> {
    const metrics = this.getMetrics();
    const threshold = 99.98; // 99.98%

    if (metrics.uptime < threshold) {
      logger.error('Uptime Threshold Below', {
        uptime: metrics.uptime,
        threshold,
        totalChecks: metrics.totalChecks,
        successfulChecks: metrics.successfulChecks,
        failedChecks: metrics.failedChecks,
        currentStreak: metrics.currentStreak,
        lastFailure: metrics.lastFailure?.toISOString(),
        lastSuccess: metrics.lastSuccess?.toISOString(),
        windowStart: metrics.windowStart.toISOString(),
        windowEnd: metrics.windowEnd.toISOString(),
      });

      // Send to Sentry if available (async, don't await to avoid blocking)
      import('./sentry.service')
        .then(({ isSentryActive, captureMessage }) => {
          if (isSentryActive()) {
            captureMessage('Uptime Threshold Below', 'error', {
              uptime: metrics.uptime,
              threshold,
              totalChecks: metrics.totalChecks,
              failedChecks: metrics.failedChecks,
            });
          }
        })
        .catch(() => {
          // Sentry not available - continue
        });

      return false;
    }

    return true;
  }

  /**
   * Get recent failures (for debugging)
   */
  getRecentFailures(limit: number = 10): HealthCheckResult[] {
    return this.checks
      .filter(c => !c.success)
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, limit);
  }
}

// Create singleton instance
export const uptimeTracker = new UptimeTracker();

/**
 * Get uptime metrics
 */
export function getUptimeMetrics(): UptimeMetrics {
  return uptimeTracker.getMetrics();
}

/**
 * Check uptime threshold
 */
export async function checkUptimeThreshold(): Promise<boolean> {
  return uptimeTracker.checkThreshold();
}

/**
 * Record health check result
 */
export function recordHealthCheck(success: boolean, responseTime?: number, error?: string): void {
  uptimeTracker.recordCheck(success, responseTime, error);
}
