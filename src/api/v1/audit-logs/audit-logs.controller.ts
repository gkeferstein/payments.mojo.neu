/**
 * Audit Logs Controller
 * Handles HTTP requests for audit log queries (platform admin only)
 */

import { Request, Response } from 'express';
import { logger } from '../../../infrastructure/logging/logger';
import { auditLogService, EntityType, AuditAction } from '../../../infrastructure/audit/audit-log.service';

const VALID_ENTITY_TYPES: EntityType[] = [
  'order', 'payment', 'invoice', 'channel_config', 'payment_provider',
  'api_key', 'customer', 'tenant_api_key', 'ledger_entry', 'tenant', 'platform_config',
];

const VALID_ACTIONS: AuditAction[] = [
  'create', 'update', 'delete', 'status_change', 'amount_change',
  'metadata_change', 'config_change', 'clear_demo_data',
];

/**
 * GET /api/v1/audit-logs
 * Query audit logs with filters (platform admin only)
 *
 * Query params:
 *  - entity_type: Filter by entity type
 *  - entity_id: Filter by entity ID
 *  - action: Filter by audit action
 *  - changed_by: Filter by who made the change
 *  - from_date: Filter from date (ISO 8601)
 *  - to_date: Filter to date (ISO 8601)
 *  - limit: Max results (default: 50, max: 1000)
 *  - offset: Pagination offset (default: 0)
 */
export async function getAuditLogs(req: Request, res: Response): Promise<void> {
  try {
    const {
      entity_type,
      entity_id,
      action,
      changed_by,
      from_date,
      to_date,
      limit = '50',
      offset = '0',
    } = req.query as Record<string, string>;

    // Validate entity_type if provided
    if (entity_type && !VALID_ENTITY_TYPES.includes(entity_type as EntityType)) {
      res.status(400).json({
        success: false,
        error: {
          message: `Invalid entity_type. Valid values: ${VALID_ENTITY_TYPES.join(', ')}`,
          code: 'VALIDATION_ERROR',
        },
      });
      return;
    }

    // Validate action if provided
    if (action && !VALID_ACTIONS.includes(action as AuditAction)) {
      res.status(400).json({
        success: false,
        error: {
          message: `Invalid action. Valid values: ${VALID_ACTIONS.join(', ')}`,
          code: 'VALIDATION_ERROR',
        },
      });
      return;
    }

    const parsedLimit = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 1000);
    const parsedOffset = Math.max(parseInt(offset, 10) || 0, 0);

    const result = await auditLogService.queryAuditLogs({
      entity_type: entity_type as EntityType | undefined,
      entity_id,
      action: action as AuditAction | undefined,
      changed_by,
      from_date: from_date ? new Date(from_date) : undefined,
      to_date: to_date ? new Date(to_date) : undefined,
      limit: parsedLimit,
      offset: parsedOffset,
    });

    res.status(200).json({
      success: true,
      data: result.entries,
      meta: {
        total: result.total,
        limit: parsedLimit,
        offset: parsedOffset,
      },
    });
  } catch (error: any) {
    logger.error('Error querying audit logs', { error: error.message });
    res.status(500).json({
      success: false,
      error: { message: 'Failed to query audit logs', code: 'INTERNAL_ERROR' },
    });
  }
}
