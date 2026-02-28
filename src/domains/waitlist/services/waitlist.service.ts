/**
 * Waitlist Service
 * Business logic layer for waitlist operations
 */

import { db } from '../../../infrastructure/database';
import { logger } from '../../../infrastructure/logging/logger';
import { createId } from '../../../utils/id';
import {
  ValidationError,
  BusinessLogicError,
  ErrorCode,
} from '../../../infrastructure/errors';
import { 
  sendWaitlistConfirmationEmail, 
  sendWaitlistActivationEmail 
} from '../../../infrastructure/notifications/email.service';

export interface WaitlistEntry {
  id: string;
  email: string;
  position: number;
  source?: string;
  invited_at?: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface CreateWaitlistEntryInput {
  email: string;
  source?: string;
}

export interface WaitlistStats {
  total: number;
  invited: number;
  pending: number;
  nextBatchSize: number;
}

export class WaitlistService {
  /**
   * Generate random position between 44 and 87
   */
  private generateRandomPosition(): number {
    return Math.floor(Math.random() * (87 - 44 + 1)) + 44;
  }

  /**
   * Join waitlist
   */
  async joinWaitlist(input: CreateWaitlistEntryInput): Promise<{ position: number }> {
    if (!input.email || !input.email.trim()) {
      throw new ValidationError(
        ErrorCode.VALIDATION_ERROR,
        'Email is required',
        'E-Mail-Adresse ist erforderlich'
      );
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(input.email.trim())) {
      throw new ValidationError(
        ErrorCode.VALIDATION_ERROR,
        'Invalid email format',
        'Ungültige E-Mail-Adresse'
      );
    }

    const email = input.email.trim().toLowerCase();

    // Check if email already exists
    const existing = await db('waitlist')
      .where('email', email)
      .first();

    if (existing) {
      // Return existing position
      logger.info('Waitlist entry already exists', { email, position: existing.position });
      return { position: existing.position };
    }

    // Generate random position (44-87)
    const position = this.generateRandomPosition();

    // Insert new entry
    // KISS: CUID statt UUID - konsistent mit auth.mojo
    const [entry] = await db('waitlist')
      .insert({
        id: createId(), // KISS: CUID wird im Code generiert (konsistent mit anderen Tabellen)
        email,
        position,
        source: input.source || 'landing',
        created_at: db.fn.now(),
        updated_at: db.fn.now(),
      })
      .returning('*');

    logger.info('New waitlist entry created', { 
      id: entry.id, 
      email, 
      position 
    });

    // KISS: Email asynchron senden (fire-and-forget)
    sendWaitlistConfirmationEmail(email, position).catch(err => {
      logger.warn('Failed to send waitlist confirmation email', { email, error: err.message });
    });

    return { position: entry.position };
  }

  /**
   * Get waitlist entries (for platform admins)
   */
  async getWaitlistEntries(params: {
    page?: number;
    limit?: number;
    invited?: boolean;
  }): Promise<{
    entries: WaitlistEntry[];
    total: number;
    page: number;
    limit: number;
  }> {
    const page = params.page || 1;
    const limit = Math.min(params.limit || 20, 100);
    const offset = (page - 1) * limit;

    // Build query
    let query = db('waitlist').select('*');

    // Filter by invited status
    if (params.invited !== undefined) {
      if (params.invited) {
        query = query.whereNotNull('invited_at');
      } else {
        query = query.whereNull('invited_at');
      }
    }

    // Get total count
    const totalResult = await query.clone().count('* as count').first();
    const total = parseInt(totalResult?.count as string, 10) || 0;

    // Get paginated entries
    const entries = await query
      .orderBy('position', 'asc')
      .orderBy('created_at', 'asc')
      .limit(limit)
      .offset(offset);

    return {
      entries: entries.map((e: any) => ({
        ...e,
        invited_at: e.invited_at ? new Date(e.invited_at) : null,
        created_at: new Date(e.created_at),
        updated_at: new Date(e.updated_at),
      })),
      total,
      page,
      limit,
    };
  }

  /**
   * Get waitlist statistics
   */
  async getWaitlistStats(): Promise<WaitlistStats> {
    const [totalResult] = await db('waitlist')
      .count('* as count');

    const [invitedResult] = await db('waitlist')
      .whereNotNull('invited_at')
      .count('* as count');

    const [pendingResult] = await db('waitlist')
      .whereNull('invited_at')
      .count('* as count');

    const total = parseInt(totalResult?.count as string, 10) || 0;
    const invited = parseInt(invitedResult?.count as string, 10) || 0;
    const pending = parseInt(pendingResult?.count as string, 10) || 0;

    return {
      total,
      invited,
      pending,
      nextBatchSize: 100, // Fixed batch size as per requirements
    };
  }

  /**
   * Remove waitlist entry
   */
  async removeWaitlistEntry(id: string): Promise<void> {
    const deleted = await db('waitlist')
      .where('id', id)
      .delete();

    if (deleted === 0) {
      throw new BusinessLogicError(
        ErrorCode.VALIDATION_ERROR,
        'Waitlist entry not found',
        'Wartelisten-Eintrag nicht gefunden'
      );
    }

    logger.info('Waitlist entry removed', { id });
  }

  /**
   * Mark entry as invited
   */
  async inviteEntry(id: string): Promise<void> {
    // First get the entry to have the email for notification
    const entry = await db('waitlist').where('id', id).first();
    
    if (!entry) {
      throw new BusinessLogicError(
        ErrorCode.VALIDATION_ERROR,
        'Waitlist entry not found',
        'Wartelisten-Eintrag nicht gefunden'
      );
    }
    
    if (entry.invited_at) {
      throw new BusinessLogicError(
        ErrorCode.VALIDATION_ERROR,
        'Entry already invited',
        'Eintrag wurde bereits eingeladen'
      );
    }

    // Update the entry
    await db('waitlist')
      .where('id', id)
      .update({
        invited_at: db.fn.now(),
        updated_at: db.fn.now(),
      });

    logger.info('Waitlist entry marked as invited', { id, email: entry.email });

    // KISS: Email asynchron senden (fire-and-forget)
    sendWaitlistActivationEmail(entry.email).catch(err => {
      logger.warn('Failed to send waitlist activation email', { email: entry.email, error: err.message });
    });
  }

  /**
   * Mark multiple entries as invited (batch)
   */
  async inviteEntries(ids: string[]): Promise<void> {
    if (!ids || ids.length === 0) {
      throw new ValidationError(
        ErrorCode.VALIDATION_ERROR,
        'IDs array is required',
        'IDs-Array ist erforderlich'
      );
    }

    // Get emails before updating (for sending emails)
    const entries = await db('waitlist')
      .whereIn('id', ids)
      .whereNull('invited_at')
      .select('id', 'email');

    const updated = await db('waitlist')
      .whereIn('id', ids)
      .whereNull('invited_at') // Only update if not already invited
      .update({
        invited_at: db.fn.now(),
        updated_at: db.fn.now(),
      });

    logger.info('Waitlist entries marked as invited', { 
      count: updated, 
      requested: ids.length 
    });

    // KISS: Emails asynchron senden (fire-and-forget)
    for (const entry of entries) {
      sendWaitlistActivationEmail(entry.email).catch(err => {
        logger.warn('Failed to send waitlist activation email', { email: entry.email, error: err.message });
      });
    }
  }
}

export const waitlistService = new WaitlistService();

