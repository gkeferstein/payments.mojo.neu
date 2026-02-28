/**
 * Request Helper Utilities
 * Gemeinsame Funktionen für Request-Verarbeitung
 * Reduziert Code-Duplikation bei Tenant-ID Extraction und Validierung
 */

import { Request } from 'express';
import { debugInfo } from './debug-logger';

/**
 * Extract tenant ID from request
 * Checks multiple sources: req.tenantId, apiKeyInfo.tenant_id, X-Tenant-Id header
 * 
 * KISS: Alle IDs sind jetzt CUIDs (konsistent mit auth.mojo)
 * Kein Mapping mehr nötig - Header hat Priorität, aber alle IDs sind bereits CUIDs
 * 
 * @param req - Express request object
 * @returns Tenant ID (CUID) or undefined
 */
export function extractTenantId(req: Request): string | undefined {
  const tenantId = (req as any).tenantId; // CUID von auth.mojo
  const apiKeyInfo = (req as any).apiKeyInfo;
  const headerTenantId = req.headers['x-tenant-id'] || req.headers['X-Tenant-Id'] as string | undefined;
  
  // KISS: Header hat Priorität (Frontend kann überschreiben)
  // Aber jetzt sind alle IDs CUIDs - kein Mapping mehr nötig!
  const finalTenantId = headerTenantId || tenantId || apiKeyInfo?.tenant_id;
  
  // ✅ KISS: Zentrale Debug-Logger-Funktion (DRY-Prinzip)
  if (req.path?.includes('/orders') || req.path === '/') {
    debugInfo('extractTenantId called', {
      path: req.path,
      tenantId: finalTenantId,
      source: headerTenantId ? 'header' : tenantId ? 'req.tenantId' : apiKeyInfo?.tenant_id ? 'apiKey' : 'none',
    });
  }
  
  return finalTenantId;
}

/**
 * Extract platform admin status from request
 * 
 * @param req - Express request object
 * @returns true if platform admin, false otherwise
 */
export function isPlatformAdmin(req: Request): boolean {
  return (req as any).isPlatformAdmin || false;
}

/**
 * Validate metadata size
 * Prevents DoS attacks via large metadata
 * 
 * @param metadata - Metadata object to validate
 * @param maxSize - Maximum size in bytes (default: 64KB)
 * @returns true if valid, throws error if invalid
 * @throws Error if metadata is too large
 */
export function validateMetadataSize(metadata: any, maxSize: number = 64 * 1024): void {
  if (!metadata) {
    return;
  }
  
  const metadataSize = JSON.stringify(metadata).length;
  if (metadataSize > maxSize) {
    throw new Error(`metadata is too large (max ${maxSize} bytes, got ${metadataSize})`);
  }
}

/**
 * Validate currency code (ISO 4217)
 * 
 * @param currency - Currency code to validate
 * @returns Uppercase currency code if valid
 * @throws Error if invalid
 */
export function validateCurrencyCode(currency: string): string {
  if (!currency || typeof currency !== 'string' || currency.length !== 3) {
    throw new Error('currency must be a valid ISO 4217 currency code (3 uppercase letters)');
  }
  
  const currencyUpper = currency.toUpperCase();
  if (!/^[A-Z]{3}$/.test(currencyUpper)) {
    throw new Error('currency must be a valid ISO 4217 currency code (3 uppercase letters)');
  }
  
  return currencyUpper;
}

/**
 * Validate positive number
 * 
 * @param value - Value to validate
 * @param fieldName - Name of the field (for error message)
 * @returns Parsed number if valid
 * @throws Error if invalid
 */
export function validatePositiveNumber(value: any, fieldName: string): number {
  if (value === null || value === undefined) {
    throw new Error(`${fieldName} is required`);
  }
  
  const num = typeof value === 'number' ? value : parseFloat(String(value));
  if (isNaN(num) || !isFinite(num) || num <= 0) {
    throw new Error(`${fieldName} must be a positive number`);
  }
  
  return num;
}

/**
 * Validate non-negative number
 * 
 * @param value - Value to validate
 * @param fieldName - Name of the field (for error message)
 * @returns Parsed number if valid
 * @throws Error if invalid
 */
export function validateNonNegativeNumber(value: any, fieldName: string): number {
  if (value === null || value === undefined) {
    throw new Error(`${fieldName} is required`);
  }
  
  const num = typeof value === 'number' ? value : parseFloat(String(value));
  if (isNaN(num) || !isFinite(num) || num < 0) {
    throw new Error(`${fieldName} must be a non-negative number`);
  }
  
  return num;
}

/**
 * Validate positive integer
 * 
 * @param value - Value to validate
 * @param fieldName - Name of the field (for error message)
 * @returns Parsed integer if valid
 * @throws Error if invalid
 */
export function validatePositiveInteger(value: any, fieldName: string): number {
  if (value === null || value === undefined) {
    throw new Error(`${fieldName} is required`);
  }
  
  const num = typeof value === 'number' ? value : parseInt(String(value), 10);
  if (isNaN(num) || !isFinite(num) || num <= 0 || !Number.isInteger(num)) {
    throw new Error(`${fieldName} must be a positive integer`);
  }
  
  return num;
}

/**
 * Validate percentage (0-100)
 * 
 * @param value - Value to validate
 * @param fieldName - Name of the field (for error message)
 * @returns Parsed number if valid
 * @throws Error if invalid
 */
export function validatePercentage(value: any, fieldName: string): number {
  if (value === null || value === undefined) {
    throw new Error(`${fieldName} is required`);
  }
  
  const num = typeof value === 'number' ? value : parseFloat(String(value));
  if (isNaN(num) || !isFinite(num) || num < 0 || num > 100) {
    throw new Error(`${fieldName} must be a number between 0 and 100`);
  }
  
  return num;
}

/**
 * Validate pagination limit
 * 
 * @param limit - Limit value to validate
 * @param maxLimit - Maximum allowed limit (default: 1000)
 * @param defaultLimit - Default limit if not provided (default: 50)
 * @returns Validated limit number
 */
export function validatePaginationLimit(limit: any, maxLimit: number = 1000, defaultLimit: number = 50): number {
  if (!limit) {
    return defaultLimit;
  }
  
  const limitNum = parseInt(String(limit), 10);
  if (isNaN(limitNum) || limitNum < 1 || limitNum > maxLimit) {
    throw new Error(`limit must be between 1 and ${maxLimit}`);
  }
  
  return limitNum;
}

/**
 * Validate pagination offset
 * 
 * @param offset - Offset value to validate
 * @param defaultOffset - Default offset if not provided (default: 0)
 * @returns Validated offset number
 */
export function validatePaginationOffset(offset: any, defaultOffset: number = 0): number {
  if (!offset) {
    return defaultOffset;
  }
  
  const offsetNum = parseInt(String(offset), 10);
  if (isNaN(offsetNum) || offsetNum < 0) {
    throw new Error('offset must be a non-negative number');
  }
  
  return offsetNum;
}

/**
 * Parse pagination parameters from query
 * 
 * @param query - Express query object
 * @param defaultLimit - Default limit if not provided (default: 50)
 * @param maxLimit - Maximum allowed limit (default: 1000)
 * @returns Pagination object with limit, offset, and page
 */
export function parsePagination(
  query: any,
  defaultLimit: number = 50,
  maxLimit: number = 1000
): { limit: number; offset: number; page: number } {
  const limit = validatePaginationLimit(query.limit, maxLimit, defaultLimit);
  const page = query.page ? Math.max(1, parseInt(String(query.page), 10) || 1) : 1;
  const offset = query.offset !== undefined 
    ? Math.max(0, parseInt(String(query.offset), 10) || 0)
    : (page - 1) * limit;
  
  return { limit, offset, page };
}

/**
 * Parse field selection from query parameter
 * Allows clients to request only specific fields (reduces payload size)
 * 
 * @param fields - Comma-separated list of fields (e.g., "id,name,status")
 * @param allowedFields - Optional whitelist of allowed fields
 * @returns Array of field names, or null if all fields should be returned
 * @example
 * parseFieldSelection("id,name,status") // ["id", "name", "status"]
 * parseFieldSelection("id,name,status", ["id", "name"]) // ["id", "name"] (filtered)
 */
export function parseFieldSelection(fields: any, allowedFields?: string[]): string[] | null {
  if (!fields || typeof fields !== 'string') {
    return null; // Return all fields
  }
  
  const fieldList = fields
    .split(',')
    .map(f => f.trim())
    .filter(f => f.length > 0);
  
  if (fieldList.length === 0) {
    return null;
  }
  
  // Filter by allowed fields if whitelist provided
  if (allowedFields && allowedFields.length > 0) {
    return fieldList.filter(f => allowedFields.includes(f));
  }
  
  return fieldList;
}

/**
 * Select specific fields from an object
 * 
 * @param obj - Object to filter
 * @param fields - Array of field names to include
 * @returns Filtered object with only selected fields
 */
export function selectFields<T extends Record<string, any>>(obj: T, fields: string[] | null): Partial<T> {
  if (!fields || fields.length === 0) {
    return obj; // Return all fields
  }
  
  const result: Partial<T> = {};
  for (const field of fields) {
    if (field in obj) {
      result[field as keyof T] = obj[field];
    }
  }
  return result;
}