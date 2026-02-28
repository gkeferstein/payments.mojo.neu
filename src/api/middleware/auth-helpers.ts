/**
 * Auth Helper Utilities
 * Gemeinsame Funktionen für alle Auth-Middleware
 * Reduziert Code-Duplikation bei Authorization-Header-Parsing und Error-Responses
 */

import { Request, Response } from 'express';
import { unauthorizedResponse } from '../../utils/response-helpers';
import { logger } from '../../infrastructure/logging/logger';

/**
 * Extract Bearer token from Authorization header
 * @param req - Express request object
 * @returns Bearer token or null if not found/invalid
 */
export function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return null;
  }

  if (!authHeader.startsWith('Bearer ')) {
    return null;
  }

  const token = authHeader.substring(7);
  if (!token || token.length < 10) {
    return null;
  }

  return token;
}

/**
 * Send authentication error response
 * @param res - Express response object
 * @param message - Error message
 * @param code - Error code (default: 'UNAUTHORIZED')
 * @param logData - Optional data to log
 */
export function sendAuthError(
  res: Response,
  message: string,
  _code: string = 'UNAUTHORIZED',
  logData?: Record<string, any>
): void {
  if (logData) {
    logger.warn('Authentication failed', logData);
  }

  unauthorizedResponse(res, message);
}

/**
 * Log authentication failure
 * @param reason - Reason for failure
 * @param req - Express request object
 * @param additionalData - Optional additional data to log
 */
export function logAuthFailure(
  reason: string,
  req: Request,
  additionalData?: Record<string, any>
): void {
  const ip = req.ip || req.socket.remoteAddress || undefined;
  const userAgent = req.get('user-agent') || undefined;

  logger.warn('Authentication failed', {
    reason,
    ip,
    userAgent,
    path: req.path,
    method: req.method,
    ...additionalData,
  });
}

/**
 * Validate Authorization header format
 * Checks if header exists and has correct Bearer format
 * @param req - Express request object
 * @param res - Express response object
 * @returns true if valid, false if invalid (and response already sent)
 */
export function validateAuthHeader(req: Request, res: Response): boolean {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    logAuthFailure('Missing Authorization header', req);
    sendAuthError(res, 'Missing Authorization header');
    return false;
  }

  if (!authHeader.startsWith('Bearer ')) {
    logAuthFailure('Invalid Authorization header format', req);
    sendAuthError(res, 'Invalid Authorization header format. Use: Bearer <token>');
    return false;
  }

  const token = authHeader.substring(7);
  if (!token || token.length < 10) {
    logAuthFailure('Invalid token format', req);
    sendAuthError(res, 'Invalid token format');
    return false;
  }

  return true;
}

