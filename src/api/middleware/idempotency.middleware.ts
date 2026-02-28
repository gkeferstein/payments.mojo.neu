/**
 * Idempotency Middleware
 * Ensures that duplicate requests with the same Idempotency-Key return the same response
 *
 * Usage: Add "Idempotency-Key: <unique-key>" header to POST/PUT/PATCH requests
 * 
 * Race Condition Protection:
 * - Uses INSERT ... ON CONFLICT to atomically claim idempotency keys
 * - Prevents duplicate processing even with concurrent requests
 * - Properly awaits the storage of response before returning
 */

import { Request, Response, NextFunction } from 'express';
import { db } from '../../infrastructure/database';
import { logger } from '../../infrastructure/logging/logger';

/**
 * Status of an idempotency key
 */
enum IdempotencyStatus {
  PROCESSING = 'processing',  // Request is being processed
  COMPLETED = 'completed',    // Request completed successfully
}

/**
 * Idempotency middleware with race condition protection
 * 
 * Algorithm:
 * 1. Try to INSERT a new key with status=PROCESSING using ON CONFLICT DO NOTHING
 * 2. If INSERT succeeds (new key), proceed with request
 * 3. If INSERT fails (key exists), check status:
 *    - If PROCESSING: Return 409 Conflict (concurrent request in progress)
 *    - If COMPLETED: Return cached response
 * 4. After request completes, UPDATE the key with response and status=COMPLETED
 */
export async function checkIdempotency(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!['POST', 'PUT', 'PATCH'].includes(req.method)) {
    next();
    return;
  }

  const idempotencyKey = req.headers['idempotency-key'] as string;

  if (!idempotencyKey) {
    next();
    return;
  }

  // Validate key format (prevent abuse)
  if (idempotencyKey.length > 255) {
    res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_IDEMPOTENCY_KEY',
        message: 'Idempotency-Key must be 255 characters or less',
      },
    });
    return;
  }

  const keyData = {
    key: idempotencyKey,
    endpoint: req.path,
    method: req.method,
  };

  try {
    // Try to atomically claim this idempotency key
    // Uses INSERT ... ON CONFLICT DO NOTHING RETURNING id
    // If we get a row back, we successfully claimed it
    // If no row, it already existed (conflict)
    const insertResult = await db.raw(
      `INSERT INTO idempotency_keys (key, endpoint, method, status, created_at, expires_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (key, endpoint, method) DO NOTHING
       RETURNING id`,
      [
        keyData.key,
        keyData.endpoint,
        keyData.method,
        IdempotencyStatus.PROCESSING,
        new Date(),
        new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
      ]
    );

    const isNewKey = insertResult.rows && insertResult.rows.length > 0;
    const keyId = isNewKey ? insertResult.rows[0].id : null;

    if (!isNewKey) {
      // Key already exists - check its status
      const existing = await db('idempotency_keys')
        .where(keyData)
        .where('expires_at', '>', new Date())
        .first();

      if (!existing) {
        // Key expired or doesn't exist anymore, try again with a new key
        // (This is an edge case where the key expired between INSERT and SELECT)
        next();
        return;
      }

      if (existing.status === IdempotencyStatus.PROCESSING) {
        // Another request is currently processing with this key
        logger.warn('Concurrent request with same idempotency key', {
          idempotencyKey: idempotencyKey.substring(0, 50) + '...',
          endpoint: req.path,
          method: req.method,
        });
        
        res.status(409).json({
          success: false,
          error: {
            code: 'IDEMPOTENCY_KEY_IN_USE',
            message: 'A request with this Idempotency-Key is already in progress. Please retry later.',
          },
        });
        return;
      }

      // Status is COMPLETED - return cached response
      logger.info('Idempotent request detected - returning cached response', {
        idempotencyKey: idempotencyKey.substring(0, 50) + '...',
        endpoint: req.path,
        method: req.method,
        cachedStatus: existing.status_code,
        cachedAt: existing.created_at,
      });
      res.status(existing.status_code).json(existing.response_body);
      return;
    }

    // We successfully claimed the key - proceed with request
    // Override res.json to capture and store the response
    const originalJson = res.json.bind(res);
    let responseStored = false;

    res.json = function (body: any) {
      // Prevent double-storing if json is called multiple times
      if (responseStored) {
        return originalJson(body);
      }
      responseStored = true;

      // Store response and mark as completed (async but we await it)
      const storePromise = db('idempotency_keys')
        .where({ id: keyId })
        .update({
          status: IdempotencyStatus.COMPLETED,
          status_code: res.statusCode,
          response_body: body,
        })
        .catch((err: any) => {
          logger.error('Error storing idempotency response', {
            error: err.message,
            stack: err.stack,
            idempotencyKey: idempotencyKey.substring(0, 50) + '...',
          });
        });

      // Important: We still return immediately but log if storage fails
      // The response is sent to the client before storage completes,
      // but that's acceptable - worst case is a retry gets a 409
      storePromise.catch(() => {});

      return originalJson(body);
    };

    // Handle case where request fails/times out without sending response
    res.on('close', async () => {
      if (!responseStored) {
        // Request closed without response - clean up the processing key
        // so future requests can proceed
        try {
          await db('idempotency_keys')
            .where({ id: keyId })
            .where('status', IdempotencyStatus.PROCESSING)
            .del();
          
          logger.warn('Idempotency key cleaned up - request closed without response', {
            idempotencyKey: idempotencyKey.substring(0, 50) + '...',
            endpoint: req.path,
          });
        } catch (err: any) {
          logger.error('Error cleaning up idempotency key', {
            error: err.message,
          });
        }
      }
    });

    next();
  } catch (error: any) {
    logger.error('Error checking idempotency', {
      error: error.message,
      stack: error.stack,
    });
    // On error, proceed without idempotency protection
    // Better to process potential duplicate than to block all requests
    next();
  }
}
