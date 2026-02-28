/**
 * Response Helper Utilities
 * Vereinheitlichte Response-Formatierung für API-Endpoints
 * Reduziert Code-Duplikation und sorgt für konsistente API-Responses
 */

import { Response } from 'express';
import { AppError } from '../infrastructure/errors';

/**
 * Standard API Response Format
 */
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
}

/**
 * Send success response
 * @param res - Express response object
 * @param data - Response data
 * @param statusCode - HTTP status code (default: 200)
 */
export function successResponse<T>(
  res: Response,
  data: T,
  statusCode: number = 200
): void {
  const response: ApiResponse<T> = {
    success: true,
    data,
  };
  res.status(statusCode).json(response);
}

/**
 * Send error response
 * @param res - Express response object
 * @param code - Error code
 * @param message - Error message
 * @param statusCode - HTTP status code (default: 400)
 * @param details - Optional error details
 */
export function errorResponse(
  res: Response,
  code: string,
  message: string,
  statusCode: number = 400,
  details?: any
): void {
  const response: ApiResponse = {
    success: false,
    error: {
      code,
      message,
      ...(details && { details }),
    },
  };
  res.status(statusCode).json(response);
}

/**
 * Send error response from AppError
 * @param res - Express response object
 * @param error - AppError instance
 */
export function errorResponseFromAppError(res: Response, error: AppError): void {
  const response: ApiResponse = {
    success: false,
    error: {
      code: error.code,
      message: error.userMessage,
      ...(error.details && { details: error.details }),
    },
  };
  res.status(error.statusCode).json(response);
}

/**
 * Send not found response
 * @param res - Express response object
 * @param resource - Resource name (e.g., "Order", "Invoice")
 * @param id - Optional resource ID
 */
export function notFoundResponse(
  res: Response,
  resource: string,
  id?: string
): void {
  const message = id
    ? `${resource} with ID ${id} not found`
    : `${resource} not found`;
  errorResponse(res, 'NOT_FOUND', message, 404);
}

/**
 * Send unauthorized response
 * @param res - Express response object
 * @param message - Optional custom message
 */
export function unauthorizedResponse(
  res: Response,
  message: string = 'Unauthorized'
): void {
  errorResponse(res, 'UNAUTHORIZED', message, 401);
}

/**
 * Send forbidden response
 * @param res - Express response object
 * @param message - Optional custom message
 */
export function forbiddenResponse(
  res: Response,
  message: string = 'Forbidden'
): void {
  errorResponse(res, 'FORBIDDEN', message, 403);
}

/**
 * Send validation error response
 * @param res - Express response object
 * @param message - Error message
 * @param details - Validation error details
 */
export function validationErrorResponse(
  res: Response,
  message: string = 'Validation failed',
  details?: any
): void {
  errorResponse(res, 'VALIDATION_ERROR', message, 400, details);
}




