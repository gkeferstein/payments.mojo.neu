/**
 * Audit Logger
 * Separate logger for critical security and administrative actions
 * Logs to dedicated audit.log file for compliance and security monitoring
 */

import winston from 'winston';
import path from 'path';

const logsDir = process.env.LOGS_DIR || './logs';

// Audit log format (JSON for structured logging)
const auditFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.json()
);

// Create audit logger instance
export const auditLogger = winston.createLogger({
  level: 'info',
  format: auditFormat,
  defaultMeta: {
    service: 'payments-mojo',
    logType: 'audit',
    environment: process.env.NODE_ENV || 'development',
  },
  transports: [
    // Console transport (always enabled)
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.printf(({ timestamp, level, message, ...meta }) => {
          const metaStr = Object.keys(meta).length ? JSON.stringify(meta) : '';
          return `${timestamp} [AUDIT ${level.toUpperCase()}] ${message} ${metaStr}`;
        })
      ),
    }),
    // File transport for audit logs
    new winston.transports.File({
      filename: path.join(logsDir, 'audit.log'),
      format: auditFormat,
      maxsize: 5242880, // 5MB
      maxFiles: 10, // Keep more audit logs (10 files)
    }),
  ],
  // Don't exit on handled exceptions
  exitOnError: false,
});

/**
 * Audit log entry interface
 */
export interface AuditLogEntry {
  action: string; // e.g., 'api_key_created', 'channel_config_updated'
  actor?: string; // User/API Key that performed the action
  resource?: string; // Resource affected (e.g., 'api_key:abc123')
  details?: Record<string, any>; // Additional details
  ip?: string; // IP address of the actor
  userAgent?: string; // User agent of the actor
  success: boolean; // Whether the action was successful
  error?: string; // Error message if action failed
}

/**
 * Log an audit event
 */
export function logAuditEvent(entry: AuditLogEntry): void {
  const logData = {
    action: entry.action,
    actor: entry.actor || 'system',
    resource: entry.resource,
    details: entry.details,
    ip: entry.ip,
    userAgent: entry.userAgent,
    success: entry.success,
    error: entry.error,
  };

  if (entry.success) {
    auditLogger.info('Audit Event', logData);
  } else {
    auditLogger.error('Audit Event Failed', logData);
  }
}

/**
 * Convenience functions for common audit events
 */
export const auditLog = {
  /**
   * Log API Key creation
   */
  apiKeyCreated: (
    apiKeyId: string,
    name: string,
    channel: string | null,
    actor?: string,
    ip?: string
  ) => {
    logAuditEvent({
      action: 'api_key_created',
      actor,
      resource: `api_key:${apiKeyId}`,
      details: { name, channel },
      ip,
      success: true,
    });
  },

  /**
   * Log API Key deletion
   */
  apiKeyDeleted: (apiKeyId: string, name: string, actor?: string, ip?: string) => {
    logAuditEvent({
      action: 'api_key_deleted',
      actor,
      resource: `api_key:${apiKeyId}`,
      details: { name },
      ip,
      success: true,
    });
  },

  /**
   * Log API Key deactivation
   */
  apiKeyDeactivated: (apiKeyId: string, name: string, actor?: string, ip?: string) => {
    logAuditEvent({
      action: 'api_key_deactivated',
      actor,
      resource: `api_key:${apiKeyId}`,
      details: { name },
      ip,
      success: true,
    });
  },

  /**
   * Log Channel Config update
   */
  channelConfigUpdated: (
    channel: string,
    changes: Record<string, any>,
    actor?: string,
    ip?: string
  ) => {
    logAuditEvent({
      action: 'channel_config_updated',
      actor,
      resource: `channel:${channel}`,
      details: { changes },
      ip,
      success: true,
    });
  },

  /**
   * Log failed authentication attempt
   */
  authenticationFailed: (reason: string, ip?: string, userAgent?: string) => {
    logAuditEvent({
      action: 'authentication_failed',
      details: { reason },
      ip,
      userAgent,
      success: false,
      error: reason,
    });
  },

  /**
   * Log successful authentication
   */
  authenticationSucceeded: (apiKeyId: string, name: string, ip?: string) => {
    logAuditEvent({
      action: 'authentication_succeeded',
      actor: `api_key:${apiKeyId}`,
      details: { name },
      ip,
      success: true,
    });
  },

  /**
   * Log invoice creation
   */
  invoiceCreated: (invoiceId: string, orderId: string, actor?: string, ip?: string) => {
    logAuditEvent({
      action: 'invoice_created',
      actor,
      resource: `invoice:${invoiceId}`,
      details: { order_id: orderId },
      ip,
      success: true,
    });
  },

  /**
   * Log invoice finalization
   */
  invoiceFinalized: (invoiceId: string, invoiceNumber: string, actor?: string, ip?: string) => {
    logAuditEvent({
      action: 'invoice_finalized',
      actor,
      resource: `invoice:${invoiceId}`,
      details: { invoice_number: invoiceNumber },
      ip,
      success: true,
    });
  },

  /**
   * Log invoice voided
   */
  invoiceVoided: (invoiceId: string, reason: string, actor?: string, ip?: string) => {
    logAuditEvent({
      action: 'invoice_voided',
      actor,
      resource: `invoice:${invoiceId}`,
      details: { reason },
      ip,
      success: true,
    });
  },

  /**
   * Log credit note creation
   */
  creditNoteCreated: (
    invoiceId: string,
    originalInvoiceId: string,
    actor?: string,
    ip?: string
  ) => {
    logAuditEvent({
      action: 'credit_note_created',
      actor,
      resource: `invoice:${invoiceId}`,
      details: { original_invoice_id: originalInvoiceId },
      ip,
      success: true,
    });
  },

  /**
   * Log invoice PDF generation
   */
  invoicePdfGenerated: (invoiceId: string, invoiceNumber: string, actor?: string, ip?: string) => {
    logAuditEvent({
      action: 'invoice_pdf_generated',
      actor,
      resource: `invoice:${invoiceId}`,
      details: { invoice_number: invoiceNumber },
      ip,
      success: true,
    });
  },

  /**
   * Log invoice template update
   */
  invoiceTemplateUpdated: (
    templateId: string,
    templateName: string,
    actor?: string,
    ip?: string
  ) => {
    logAuditEvent({
      action: 'invoice_template_updated',
      actor,
      resource: `invoice_template:${templateId}`,
      details: { template_name: templateName },
      ip,
      success: true,
    });
  },

  /**
   * Log custom audit event
   */
  custom: (entry: AuditLogEntry) => {
    logAuditEvent(entry);
  },
};

export default auditLogger;
