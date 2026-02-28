/**
 * Contract Test Helpers
 * Utilities for validating API contracts
 */

import { readFileSync, existsSync } from 'fs';
import { join } from 'path';

/**
 * Load OpenAPI schema if it exists
 */
export function loadOpenApiSchema(rootDir: string = __dirname): any | null {
  const possiblePaths = [
    join(rootDir, '../../openapi.json'),
    join(rootDir, '../../swagger.json'),
    join(rootDir, '../../docs/openapi.json'),
  ];

  for (const schemaPath of possiblePaths) {
    if (existsSync(schemaPath)) {
      try {
        const content = readFileSync(schemaPath, 'utf-8');
        return JSON.parse(content);
      } catch (error) {
        console.warn(`Failed to load OpenAPI schema from ${schemaPath}:`, error);
      }
    }
  }

  return null;
}

/**
 * Validate response matches expected contract structure
 */
export function validateContractResponse(
  response: any,
  expectedStructure: {
    success?: boolean;
    data?: any;
    error?: any;
    meta?: any;
  }
): boolean {
  if (expectedStructure.success !== undefined) {
    if (response.success !== expectedStructure.success) {
      return false;
    }
  }

  if (expectedStructure.data !== undefined && response.success) {
    if (!response.data) {
      return false;
    }
  }

  if (expectedStructure.error !== undefined && !response.success) {
    if (!response.error) {
      return false;
    }
  }

  return true;
}

/**
 * Check for breaking changes in API response
 */
export function detectBreakingChanges(
  currentResponse: any,
  previousContract: any
): string[] {
  const breakingChanges: string[] = [];

  // Check for removed fields
  if (previousContract.required) {
    for (const requiredField of previousContract.required) {
      if (!currentResponse[requiredField]) {
        breakingChanges.push(`Required field '${requiredField}' is missing`);
      }
    }
  }

  // Check for changed types
  if (previousContract.type) {
    const currentType = typeof currentResponse;
    if (currentType !== previousContract.type) {
      breakingChanges.push(
        `Type changed from '${previousContract.type}' to '${currentType}'`
      );
    }
  }

  return breakingChanges;
}

