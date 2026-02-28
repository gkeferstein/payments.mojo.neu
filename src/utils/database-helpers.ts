/**
 * Database Helper Utilities
 * Gemeinsame Funktionen für Repository-Operationen
 * Reduziert Code-Duplikation bei JSON-Parsing und Typ-Konvertierungen
 */

/**
 * Parse metadata field from database (can be string or object)
 * Handles invalid JSON, circular references, and null/undefined values safely
 * @param value - Metadata value from database
 * @returns Parsed metadata object (always returns an object, never null/undefined)
 */
export function parseMetadata(value: any): Record<string, any> {
  // Handle null/undefined
  if (value === null || value === undefined) {
    return {};
  }

  // If already an object, return it (but ensure it's not null)
  if (typeof value === 'object' && !Array.isArray(value)) {
    // Check for circular references by attempting to stringify
    try {
      JSON.stringify(value);
      return value;
    } catch (error) {
      // Circular reference detected - return empty object
      return {};
    }
  }

  // If it's a string, try to parse it
  if (typeof value === 'string') {
    // Empty string returns empty object
    if (value.trim() === '') {
      return {};
    }
    try {
      const parsed = JSON.parse(value);
      // Ensure parsed result is an object
      if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
        return parsed;
      }
      // If parsed result is not an object, return empty object
      return {};
    } catch (error) {
      // Invalid JSON - return empty object
      return {};
    }
  }

  // For any other type (number, boolean, array, etc.), return empty object
  return {};
}

/**
 * Safely parse float value with default fallback
 * @param value - Value to parse
 * @param defaultValue - Default value if parsing fails (default: 0)
 * @returns Parsed float or default value
 */
export function parseFloatSafe(value: any, defaultValue: number = 0): number {
  if (value === null || value === undefined || value === '') {
    return defaultValue;
  }
  const parsed = parseFloat(value);
  return isNaN(parsed) ? defaultValue : parsed;
}

/**
 * Safely parse integer value with default fallback
 * @param value - Value to parse
 * @param defaultValue - Default value if parsing fails (default: 0)
 * @returns Parsed integer or default value
 */
export function parseIntSafe(value: any, defaultValue: number = 0): number {
  if (value === null || value === undefined || value === '') {
    return defaultValue;
  }
  const parsed = parseInt(value, 10);
  return isNaN(parsed) ? defaultValue : parsed;
}

/**
 * Safely parse date value
 * @param value - Value to parse
 * @returns Parsed Date or undefined if invalid
 */
export function parseDateSafe(value: any): Date | undefined {
  if (!value) {
    return undefined;
  }
  const date = new Date(value);
  return isNaN(date.getTime()) ? undefined : date;
}

/**
 * Safely parse boolean value
 * @param value - Value to parse
 * @param defaultValue - Default value if parsing fails (default: false)
 * @returns Parsed boolean or default value
 */
export function parseBooleanSafe(value: any, defaultValue: boolean = false): boolean {
  if (value === null || value === undefined) {
    return defaultValue;
  }
  if (typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'string') {
    return value.toLowerCase() === 'true' || value === '1';
  }
  return Boolean(value);
}

/**
 * Parse and validate date string
 * Throws error if date is invalid
 * @param dateString - Date string to parse
 * @param fieldName - Name of the field (for error message)
 * @returns Parsed Date object
 * @throws Error if date is invalid
 */
export function parseAndValidateDate(dateString: string | undefined, fieldName: string): Date {
  if (!dateString) {
    throw new Error(`${fieldName} is required`);
  }
  
  const date = new Date(dateString);
  if (isNaN(date.getTime())) {
    throw new Error(`Invalid ${fieldName} format. Use ISO 8601 format (YYYY-MM-DD or YYYY-MM-DDTHH:mm:ssZ)`);
  }
  
  return date;
}

/**
 * Escape CSV value to prevent CSV injection
 * Escapes special characters and wraps in quotes if necessary
 * @param value - Value to escape
 * @returns Escaped CSV value
 */
export function escapeCsvValue(value: any): string {
  if (value === null || value === undefined) {
    return '';
  }
  
  const stringValue = String(value);
  
  // Escape quotes by doubling them
  const escaped = stringValue.replace(/"/g, '""');
  
  // Wrap in quotes if value contains comma, quote, newline, or starts with =, +, -, @
  if (stringValue.includes(',') || 
      stringValue.includes('"') || 
      stringValue.includes('\n') || 
      stringValue.includes('\r') ||
      /^[=+\-@]/.test(stringValue)) {
    return `"${escaped}"`;
  }
  
  return stringValue;
}