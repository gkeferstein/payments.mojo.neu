/**
 * Debug Logger Utility
 * Zentrale Funktion für Debug-Logging (DRY-Prinzip)
 * Verhindert Code-Duplikation bei Debug-Logging-Patterns
 */

import { logger } from '../infrastructure/logging/logger';

/**
 * Debug log only in development environment
 * 
 * @param message - Log message
 * @param data - Optional data object to log
 */
export function debugLog(message: string, data?: any): void {
  if (process.env.NODE_ENV === 'development') {
    logger.debug(message, data);
  }
}

/**
 * Info log only in development environment
 * 
 * @param message - Log message
 * @param data - Optional data object to log
 */
export function debugInfo(message: string, data?: any): void {
  if (process.env.NODE_ENV === 'development') {
    logger.info(message, data);
  }
}
