/**
 * Environment Configuration Utility
 * Loads environment variables with support for .env.local overrides
 * 
 * Priority (highest to lowest):
 * 1. .env.local (local overrides, not committed to git)
 * 2. .env (standard configuration, not committed to git)
 * 3. System environment variables (already set)
 * 
 * This matches Next.js behavior for consistency across the codebase.
 */

import dotenv from 'dotenv';
import path from 'path';
import { existsSync } from 'fs';
import { logger } from '../infrastructure/logging/logger';

/**
 * Load environment variables from .env files
 * Supports .env.local for local development overrides
 * 
 * @param options - Optional configuration
 * @param options.silent - Don't log which files were loaded (default: false)
 * @returns Object with info about loaded files
 */
export function loadEnv(options: { silent?: boolean } = {}): {
  loadedLocal: boolean;
  loadedEnv: boolean;
} {
  const { silent = false } = options;
  const projectRoot = process.cwd();
  
  let loadedLocal = false;
  let loadedEnv = false;

  // 1. Load .env.local first (highest priority for local overrides)
  const envLocalPath = path.resolve(projectRoot, '.env.local');
  if (existsSync(envLocalPath)) {
    const result = dotenv.config({ path: envLocalPath, override: false });
    if (!result.error) {
      loadedLocal = true;
      if (!silent) {
        logger.info('Loaded .env.local (local overrides)');
      }
    } else if (!silent) {
      logger.warn('Failed to load .env.local', { error: result.error.message });
    }
  }

  // 2. Load .env (standard configuration, will not override .env.local values)
  const envPath = path.resolve(projectRoot, '.env');
  if (existsSync(envPath)) {
    const result = dotenv.config({ path: envPath, override: false });
    if (!result.error) {
      loadedEnv = true;
      if (!silent) {
        logger.info('Loaded .env (standard configuration)');
      }
    } else if (!silent) {
      logger.warn('Failed to load .env', { error: result.error.message });
    }
  } else if (!silent) {
    logger.warn('.env file not found. Using system environment variables only.');
  }

  return { loadedLocal, loadedEnv };
}

