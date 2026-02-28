/**
 * Encryption Service
 * Centralized encryption/decryption service for sensitive data
 * Uses AES-256-GCM encryption with ENCRYPTION_KEY from environment
 */

import crypto from 'crypto';
import { getEncryptionKey } from './security.validation';
import { logger } from '../logging/logger';

/**
 * Derive a deterministic salt from the encryption key.
 * This is more secure than a hardcoded 'salt' string while remaining
 * backward-compatible with existing encrypted data (same key → same salt → same derived key).
 */
function deriveSalt(secret: string): Buffer {
  return crypto.createHash('sha256').update(secret + ':mojo-encryption-salt-v1').digest().subarray(0, 16);
}

export class EncryptionService {
  /**
   * Encrypt sensitive text using AES-256-GCM
   * Returns format: iv:authTag:encryptedText (hex encoded)
   */
  static encrypt(text: string): string {
    try {
      const secret = getEncryptionKey();
      const key = crypto.scryptSync(secret, deriveSalt(secret), 32);
      const iv = crypto.randomBytes(16);
      const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);

      let encrypted = cipher.update(text, 'utf8', 'hex');
      encrypted += cipher.final('hex');
      const authTag = cipher.getAuthTag();

      return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
    } catch (error) {
      logger.error('Failed to encrypt data', error instanceof Error ? error : undefined);
      throw new Error('Encryption failed');
    }
  }

  /**
   * Decrypt encrypted text
   * Expects format: iv:authTag:encryptedText (hex encoded)
   */
  static decrypt(encrypted: string): string {
    const secret = getEncryptionKey();
    const [ivHex, authTagHex, encryptedText] = encrypted.split(':');

    if (!ivHex || !authTagHex || !encryptedText) {
      throw new Error('Invalid encrypted data format');
    }

    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(authTagHex, 'hex');

    // Try with new derived salt first, fall back to legacy hardcoded salt
    // for backward compatibility with data encrypted before the salt fix
    const salts = [deriveSalt(secret), 'salt'] as const;
    for (const salt of salts) {
      try {
        const key = crypto.scryptSync(secret, salt, 32);
        const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
        decipher.setAuthTag(authTag);
        let decrypted = decipher.update(encryptedText, 'hex', 'utf8');
        decrypted += decipher.final('utf8');
        return decrypted;
      } catch {
        // Try next salt
      }
    }

    logger.error('Failed to decrypt data with both new and legacy salt');
    throw new Error('Decryption failed');
  }

  /**
   * Check if a string is encrypted (has the expected format)
   */
  static isEncrypted(value: string | null | undefined): boolean {
    if (!value) return false;
    const parts = value.split(':');
    return parts.length === 3 && parts.every((part) => /^[0-9a-f]+$/i.test(part));
  }

  /**
   * Encrypt value if it's not already encrypted
   */
  static encryptIfNeeded(value: string | null | undefined): string | null {
    if (!value) return null;
    if (this.isEncrypted(value)) return value; // Already encrypted
    return this.encrypt(value);
  }

  /**
   * Decrypt value if it's encrypted, otherwise return as-is
   */
  static decryptIfNeeded(value: string | null | undefined): string | null {
    if (!value) return null;
    if (!this.isEncrypted(value)) return value; // Not encrypted
    try {
      return this.decrypt(value);
    } catch (error) {
      logger.warn('Failed to decrypt value, returning as-is', {
        error: error instanceof Error ? error.message : String(error),
      });
      return value; // Return as-is if decryption fails
    }
  }
}

export const encryptionService = EncryptionService;
