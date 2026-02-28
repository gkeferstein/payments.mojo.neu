/**
 * Resend API Service
 * Fetches real data from Resend API
 */

import { logger } from '../logging/logger';

interface ResendEmail {
  id: string;
  to: string;
  subject: string;
  status: string;
  sentAt: string;
  deliveredAt?: string;
  openedAt?: string;
}

interface ResendStats {
  totalEmails: number;
  emailsLast24h: number;
  emailsLast7d: number;
  delivered: number;
  failed: number;
  bounced: number;
  opened: number;
  clicked: number;
}

export class ResendApiService {
  private baseUrl = 'https://api.resend.com';
  private apiKey: string | null = null;

  constructor() {
    this.apiKey = process.env.RESEND_API_KEY || null;
  }

  /**
   * Check if Resend API is configured
   */
  isConfigured(): boolean {
    return !!this.apiKey;
  }

  /**
   * Fetch emails from Resend
   */
  async getEmails(limit: number = 10): Promise<ResendEmail[]> {
    if (!this.isConfigured()) {
      return [];
    }

    try {
      const url = `${this.baseUrl}/emails?limit=${limit}`;
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        logger.warn('Failed to fetch Resend emails', {
          status: response.status,
          statusText: response.statusText,
        });
        return [];
      }

      const data = (await response.json()) as { data?: any[] };
      const emails = data.data || [];

      return emails.map((email: any) => ({
        id: email.id,
        to: Array.isArray(email.to) ? email.to[0] : email.to,
        subject: email.subject || 'No subject',
        status: email.last_event || 'pending',
        sentAt: email.created_at,
        deliveredAt: email.last_event === 'delivered' ? email.created_at : undefined,
        openedAt: email.last_event === 'opened' ? email.created_at : undefined,
      }));
    } catch (error: any) {
      logger.error('Error fetching Resend emails', {
        error: error.message,
        stack: error.stack,
      });
      return [];
    }
  }

  /**
   * Get statistics from Resend
   */
  async getStats(): Promise<ResendStats | null> {
    if (!this.isConfigured()) {
      return null;
    }

    try {
      // Fetch recent emails to calculate stats
      const url = `${this.baseUrl}/emails?limit=100`;
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        logger.warn('Failed to fetch Resend stats', {
          status: response.status,
        });
        return null;
      }

      const data = (await response.json()) as { data?: any[] };
      const emails = data.data || [];
      const now = new Date();
      const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const last7d = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

      const stats: ResendStats = {
        totalEmails: emails.length,
        emailsLast24h: 0,
        emailsLast7d: 0,
        delivered: 0,
        failed: 0,
        bounced: 0,
        opened: 0,
        clicked: 0,
      };

      emails.forEach((email: any) => {
        const sentAt = new Date(email.created_at);
        const status = email.last_event || 'pending';

        if (sentAt >= last24h) {
          stats.emailsLast24h++;
        }
        if (sentAt >= last7d) {
          stats.emailsLast7d++;
        }

        switch (status) {
          case 'delivered':
            stats.delivered++;
            break;
          case 'bounced':
            stats.bounced++;
            stats.failed++;
            break;
          case 'failed':
            stats.failed++;
            break;
          case 'opened':
            stats.opened++;
            break;
          case 'clicked':
            stats.clicked++;
            break;
        }
      });

      return stats;
    } catch (error: any) {
      logger.error('Error fetching Resend stats', {
        error: error.message,
      });
      return null;
    }
  }
}

export const resendApiService = new ResendApiService();

