/**
 * Audit Log Service
 * Centralized service for logging all critical changes to the audit_log table
 * 
 * Features:
 * - Retry with exponential backoff
 * - In-memory queue for failed entries (DSGVO/GoBD compliance)
 * - Automatic queue flush attempts
 */

import { db } from '../database';
import { logger } from '../logging/logger';
import { createId } from '../../utils/id';

export type EntityType =
  | 'order'
  | 'payment'
  | 'invoice'
  | 'channel_config'
  | 'payment_provider'
  | 'api_key'
  | 'customer'
  | 'tenant_api_key'
  | 'ledger_entry'
  | 'tenant'
  | 'platform_config';
export type AuditAction =
  | 'create'
  | 'update'
  | 'delete'
  | 'status_change'
  | 'amount_change'
  | 'metadata_change'
  | 'config_change'
  | 'clear_demo_data';

export interface AuditLogEntry {
  entity_type: EntityType;
  entity_id?: string;
  action: AuditAction;
  field_name?: string;
  old_value?: any;
  new_value?: any;
  changed_by: string;
  change_reason?: string;
  request_id?: string;
  metadata?: Record<string, any>;
}

interface QueuedAuditEntry extends AuditLogEntry {
  queued_at: Date;
  retry_count: number;
}

export class AuditLogService {
  private static readonly MAX_RETRIES = 3;
  private static readonly RETRY_DELAY_MS = 100; // 100ms initial delay
  private static readonly MAX_QUEUE_SIZE = 1000; // Maximum entries to keep in memory
  private static readonly QUEUE_FLUSH_INTERVAL_MS = 30000; // 30 seconds

  // In-memory queue for failed audit log entries
  private static failedQueue: QueuedAuditEntry[] = [];
  private static flushInterval: NodeJS.Timeout | null = null;
  private static isFlushingQueue = false;

  /**
   * Initialize the queue flush interval
   * Should be called on application startup
   */
  static initializeQueueFlush(): void {
    if (this.flushInterval) {
      return; // Already initialized
    }

    this.flushInterval = setInterval(async () => {
      await this.flushQueue();
    }, this.QUEUE_FLUSH_INTERVAL_MS);

    // Don't keep the process alive just for this interval
    this.flushInterval.unref();

    logger.info('Audit log queue flush initialized', {
      intervalMs: this.QUEUE_FLUSH_INTERVAL_MS,
    });
  }

  /**
   * Stop the queue flush interval
   * Should be called on application shutdown
   */
  static stopQueueFlush(): void {
    if (this.flushInterval) {
      clearInterval(this.flushInterval);
      this.flushInterval = null;
    }
  }

  /**
   * Attempt to flush queued entries to the database
   */
  static async flushQueue(): Promise<{ flushed: number; remaining: number }> {
    if (this.isFlushingQueue || this.failedQueue.length === 0) {
      return { flushed: 0, remaining: this.failedQueue.length };
    }

    this.isFlushingQueue = true;
    let flushedCount = 0;

    try {
      // Process queue in batches to avoid overwhelming the database
      const entriesToProcess = [...this.failedQueue];
      this.failedQueue = [];

      for (const entry of entriesToProcess) {
        try {
          await db('audit_log').insert({
            id: createId(), // KISS: CUID für audit_log (konsistent mit anderen Tabellen)
            entity_type: entry.entity_type,
            entity_id: entry.entity_id,
            action: entry.action,
            field_name: entry.field_name,
            old_value: entry.old_value ? JSON.stringify(entry.old_value) : null,
            new_value: entry.new_value ? JSON.stringify(entry.new_value) : null,
            changed_by: entry.changed_by,
            change_reason: entry.change_reason,
            request_id: entry.request_id,
            metadata: {
              ...entry.metadata,
              _queued_at: entry.queued_at.toISOString(),
              _retry_count: entry.retry_count,
            },
            changed_at: entry.queued_at, // Use original timestamp
          });
          flushedCount++;
        } catch {
          // Re-queue failed entries with increased retry count
          entry.retry_count++;
          if (entry.retry_count < 10) { // Max 10 total retries
            this.failedQueue.push(entry);
          } else {
            // Log to file as last resort for DSGVO compliance
            logger.error('CRITICAL: Audit log entry permanently failed', {
              entry: {
                entity_type: entry.entity_type,
                entity_id: entry.entity_id,
                action: entry.action,
                changed_by: entry.changed_by,
                queued_at: entry.queued_at.toISOString(),
              },
              retryCount: entry.retry_count,
            });
          }
        }
      }

      if (flushedCount > 0) {
        logger.info('Audit log queue flushed', {
          flushed: flushedCount,
          remaining: this.failedQueue.length,
        });
      }
    } finally {
      this.isFlushingQueue = false;
    }

    return { flushed: flushedCount, remaining: this.failedQueue.length };
  }

  /**
   * Get queue status for monitoring
   */
  static getQueueStatus(): { size: number; oldestEntry: Date | null } {
    return {
      size: this.failedQueue.length,
      oldestEntry: this.failedQueue.length > 0 ? this.failedQueue[0].queued_at : null,
    };
  }

  /**
   * Retry helper function with exponential backoff
   */
  private static async retryWithBackoff<T>(
    fn: () => Promise<T>,
    maxRetries: number = this.MAX_RETRIES,
    delayMs: number = this.RETRY_DELAY_MS
  ): Promise<T> {
    let lastError: Error | unknown;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error;

        // Don't retry on the last attempt
        if (attempt < maxRetries - 1) {
          // Exponential backoff: delay * 2^attempt
          const backoffDelay = delayMs * Math.pow(2, attempt);
          await new Promise((resolve) => setTimeout(resolve, backoffDelay));
        }
      }
    }

    throw lastError;
  }

  /**
   * Add entry to queue if database write fails
   */
  private static queueEntry(entry: AuditLogEntry): void {
    if (this.failedQueue.length >= this.MAX_QUEUE_SIZE) {
      // Remove oldest entry to make room
      const removed = this.failedQueue.shift();
      logger.warn('Audit log queue full, dropping oldest entry', {
        droppedEntry: {
          entity_type: removed?.entity_type,
          entity_id: removed?.entity_id,
          action: removed?.action,
        },
      });
    }

    this.failedQueue.push({
      ...entry,
      queued_at: new Date(),
      retry_count: 0,
    });
  }

  /**
   * Log an audit entry with retry mechanism and queue fallback
   * 
   * This method NEVER throws - it queues failed entries for later retry
   * to ensure DSGVO/GoBD compliance even during database issues.
   */
  static async log(entry: AuditLogEntry): Promise<void> {
    try {
      await this.retryWithBackoff(async () => {
        await db('audit_log').insert({
          id: createId(), // KISS: CUID für audit_log (konsistent mit anderen Tabellen)
          entity_type: entry.entity_type,
          entity_id: entry.entity_id,
          action: entry.action,
          field_name: entry.field_name,
          old_value: entry.old_value ? JSON.stringify(entry.old_value) : null,
          new_value: entry.new_value ? JSON.stringify(entry.new_value) : null,
          changed_by: entry.changed_by,
          change_reason: entry.change_reason,
          request_id: entry.request_id,
          metadata: entry.metadata || {},
          changed_at: db.fn.now(),
        });
      });
    } catch (error) {
      // Queue the entry for later retry - ensures no audit data is lost
      this.queueEntry(entry);

      // Log the error for monitoring
      logger.error('Audit log write failed, entry queued for retry', {
        entry: {
          entity_type: entry.entity_type,
          entity_id: entry.entity_id,
          action: entry.action,
        },
        queueSize: this.failedQueue.length,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }

  /**
   * Log a status change
   */
  static async logStatusChange(
    entityType: EntityType,
    entityId: string,
    oldStatus: string,
    newStatus: string,
    changedBy: string,
    changeReason?: string,
    requestId?: string,
    metadata?: Record<string, any>
  ): Promise<void> {
    await this.log({
      entity_type: entityType,
      entity_id: entityId,
      action: 'status_change',
      field_name: 'status',
      old_value: oldStatus,
      new_value: newStatus,
      changed_by: changedBy,
      change_reason: changeReason,
      request_id: requestId,
      metadata,
    });
  }

  /**
   * Log an amount change
   */
  static async logAmountChange(
    entityType: EntityType,
    entityId: string,
    fieldName: string,
    oldAmount: number,
    newAmount: number,
    changedBy: string,
    changeReason?: string,
    requestId?: string,
    metadata?: Record<string, any>
  ): Promise<void> {
    await this.log({
      entity_type: entityType,
      entity_id: entityId,
      action: 'amount_change',
      field_name: fieldName,
      old_value: oldAmount,
      new_value: newAmount,
      changed_by: changedBy,
      change_reason: changeReason,
      request_id: requestId,
      metadata,
    });
  }

  /**
   * Log a metadata change
   */
  static async logMetadataChange(
    entityType: EntityType,
    entityId: string,
    oldMetadata: Record<string, any>,
    newMetadata: Record<string, any>,
    changedBy: string,
    changeReason?: string,
    requestId?: string
  ): Promise<void> {
    await this.log({
      entity_type: entityType,
      entity_id: entityId,
      action: 'metadata_change',
      field_name: 'metadata',
      old_value: oldMetadata,
      new_value: newMetadata,
      changed_by: changedBy,
      change_reason: changeReason,
      request_id: requestId,
    });
  }

  /**
   * Log a configuration change (for settings, channel configs, payment providers)
   */
  static async logConfigChange(
    entityType: EntityType,
    entityId: string,
    fieldName: string,
    oldValue: any,
    newValue: any,
    changedBy: string,
    changeReason?: string,
    requestId?: string,
    metadata?: Record<string, any>
  ): Promise<void> {
    await this.log({
      entity_type: entityType,
      entity_id: entityId,
      action: 'config_change',
      field_name: fieldName,
      old_value: oldValue,
      new_value: newValue,
      changed_by: changedBy,
      change_reason: changeReason,
      request_id: requestId,
      metadata,
    });
  }

  /**
   * Get audit log entries for an entity
   */
  static async getAuditLog(
    entityType: EntityType,
    entityId: string,
    limit: number = 100
  ): Promise<any[]> {
    return await db('audit_log')
      .where({
        entity_type: entityType,
        entity_id: entityId,
      })
      .orderBy('changed_at', 'desc')
      .limit(limit);
  }

  /**
   * Get audit log entries by action
   */
  static async getAuditLogByAction(action: AuditAction, limit: number = 100): Promise<any[]> {
    return await db('audit_log').where('action', action).orderBy('changed_at', 'desc').limit(limit);
  }

  /**
   * Get audit log entries by changed_by
   */
  static async getAuditLogByChangedBy(changedBy: string, limit: number = 100): Promise<any[]> {
    return await db('audit_log')
      .where('changed_by', changedBy)
      .orderBy('changed_at', 'desc')
      .limit(limit);
  }

  /**
   * Query audit logs with flexible filters
   * Used by the audit log query API (platform admin only)
   */
  static async queryAuditLogs(filters: {
    entity_type?: EntityType;
    entity_id?: string;
    action?: AuditAction;
    changed_by?: string;
    from_date?: Date;
    to_date?: Date;
    limit?: number;
    offset?: number;
  }): Promise<{ entries: any[]; total: number }> {
    const query = db('audit_log');

    if (filters.entity_type) query.where('entity_type', filters.entity_type);
    if (filters.entity_id) query.where('entity_id', filters.entity_id);
    if (filters.action) query.where('action', filters.action);
    if (filters.changed_by) query.where('changed_by', filters.changed_by);
    if (filters.from_date) query.where('changed_at', '>=', filters.from_date);
    if (filters.to_date) query.where('changed_at', '<=', filters.to_date);

    // Get total count before pagination
    const totalResult = await query.clone().count('* as count').first();
    const total = parseInt((totalResult?.count as string) || '0', 10);

    // Apply pagination
    const limit = Math.min(filters.limit || 50, 1000);
    const offset = filters.offset || 0;
    query.orderBy('changed_at', 'desc').limit(limit).offset(offset);

    const entries = await query;

    return { entries, total };
  }
}

export const auditLogService = AuditLogService;
