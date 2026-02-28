/**
 * Sentry API Service
 * Fetches real data from Sentry API
 */

import { logger } from '../logging/logger';

interface SentryIssue {
  id: string;
  title: string;
  level: string;
  count: number;
  lastSeen: string;
  firstSeen: string;
  status: string;
}

interface SentryStats {
  totalErrors: number;
  errorsLast24h: number;
  errorsLast7d: number;
  criticalErrors: number;
  resolvedErrors: number;
}

export class SentryApiService {
  private baseUrl = 'https://sentry.io/api/0';
  private authToken: string | null = null;
  private orgSlug: string | null = null;
  private projectSlug: string | null = null;

  constructor() {
    this.authToken = process.env.SENTRY_AUTH_TOKEN || null;
    this.orgSlug = process.env.SENTRY_ORG || null;
    this.projectSlug = process.env.SENTRY_PROJECT || null;
  }

  /**
   * Check if Sentry API is configured
   */
  isConfigured(): boolean {
    return !!(this.authToken && this.orgSlug && this.projectSlug);
  }

  /**
   * Fetch issues from Sentry
   */
  async getIssues(limit: number = 10): Promise<SentryIssue[]> {
    if (!this.isConfigured()) {
      return [];
    }

    try {
      const url = `${this.baseUrl}/projects/${this.orgSlug}/${this.projectSlug}/issues/`;
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${this.authToken}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        logger.warn('Failed to fetch Sentry issues', {
          status: response.status,
          statusText: response.statusText,
        });
        return [];
      }

      const issues = (await response.json()) as any[];
      return issues.slice(0, limit).map((issue: any) => ({
        id: issue.id,
        title: issue.title,
        level: issue.level || 'error',
        count: issue.count || 0,
        lastSeen: issue.lastSeen,
        firstSeen: issue.firstSeen,
        status: issue.status,
      }));
    } catch (error: any) {
      logger.error('Error fetching Sentry issues', {
        error: error.message,
        stack: error.stack,
      });
      return [];
    }
  }

  /**
   * Get statistics from Sentry
   */
  async getStats(): Promise<SentryStats | null> {
    if (!this.isConfigured()) {
      return null;
    }

    try {
      // Get all issues to calculate stats
      const url = `${this.baseUrl}/projects/${this.orgSlug}/${this.projectSlug}/issues/`;
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${this.authToken}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        logger.warn('Failed to fetch Sentry stats', {
          status: response.status,
        });
        return null;
      }

      const issues = (await response.json()) as any[];
      const now = new Date();
      const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const last7d = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

      const stats: SentryStats = {
        totalErrors: issues.length,
        errorsLast24h: 0,
        errorsLast7d: 0,
        criticalErrors: 0,
        resolvedErrors: 0,
      };

      issues.forEach((issue: any) => {
        const lastSeen = new Date(issue.lastSeen);
        
        if (lastSeen >= last24h) {
          stats.errorsLast24h += issue.count || 0;
        }
        if (lastSeen >= last7d) {
          stats.errorsLast7d += issue.count || 0;
        }
        if (issue.level === 'fatal' || issue.level === 'error') {
          stats.criticalErrors++;
        }
        if (issue.status === 'resolved') {
          stats.resolvedErrors++;
        }
      });

      return stats;
    } catch (error: any) {
      logger.error('Error fetching Sentry stats', {
        error: error.message,
      });
      return null;
    }
  }
}

export const sentryApiService = new SentryApiService();

