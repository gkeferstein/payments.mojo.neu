/**
 * Security Utilities
 * Common security functions for data sanitization and webhook validation
 */

import crypto from 'crypto';
import { logger } from '../infrastructure/logging/logger';

/**
 * Sanitize data by redacting sensitive fields
 * Used for logging to prevent sensitive data exposure
 *
 * @param data - Data object to sanitize
 * @returns Sanitized data object with sensitive fields redacted
 */
export function sanitizeData(data: any): any {
  if (!data || typeof data !== 'object') {
    return data;
  }

  const sanitized = { ...data };
  const sensitiveFields = [
    'password',
    'token',
    'secret',
    'apiKey',
    'authorization',
    'adminPassword',
    'api_key',
    'client_secret',
    'access_token',
    'refresh_token',
    'bearer_token',
    'stripe_secret_key',
    'credit_card',
    'cvv',
    'card_number',
    'key_hash',
    'webhook_secret',
    'encryption_key',
  ];

  for (const field of sensitiveFields) {
    if (sanitized[field]) {
      sanitized[field] = '[REDACTED]';
    }
  }

  // Recursively sanitize nested objects
  for (const key in sanitized) {
    if (sanitized[key] && typeof sanitized[key] === 'object' && !Array.isArray(sanitized[key])) {
      sanitized[key] = sanitizeData(sanitized[key]);
    }
  }

  return sanitized;
}

/**
 * Verify webhook signature using timing-safe comparison
 * Supports both Base64 and Hex encoded signatures
 *
 * @param signature - Signature from webhook header
 * @param body - Request body (string, Buffer, or object)
 * @param secret - Webhook secret for HMAC validation
 * @param debug - Enable debug logging
 * @returns true if signature is valid, false otherwise
 */
export function verifyWebhookSignature(
  signature: string,
  body: string | Buffer | object,
  secret: string,
  debug = false
): boolean {
  if (!signature || !body || !secret) {
    if (debug) {
      logger.debug('[Signature Debug] Fehlende Parameter:', {
        signature: !!signature,
        body: !!body,
        secret: !!secret,
      });
    }
    return false;
  }

  // Berechne erwarteten Hash (als Buffer für Vergleich)
  const bodyString =
    typeof body === 'string'
      ? body
      : Buffer.isBuffer(body)
        ? body.toString('utf8')
        : JSON.stringify(body);

  if (debug) {
    logger.debug('[Signature Debug] Body-String Typ:', typeof bodyString);
    logger.debug('[Signature Debug] Body-String Länge:', bodyString.length);
    logger.debug('[Signature Debug] Body-String erste 200 Zeichen:', bodyString.substring(0, 200));
    logger.debug(
      '[Signature Debug] Body-String letzte 200 Zeichen:',
      bodyString.substring(Math.max(0, bodyString.length - 200))
    );
    logger.debug('[Signature Debug] Secret Länge:', secret.length);
    logger.debug('[Signature Debug] Secret erste 10 Zeichen:', secret.substring(0, 10) + '...');
  }

  const expectedHashBuffer = crypto
    .createHmac('sha256', secret)
    .update(bodyString, 'utf8')
    .digest();

  // Berechne erwarteten Hash als Hex und Base64 für Vergleich
  const expectedHashHex = expectedHashBuffer.toString('hex');
  const expectedHashBase64 = expectedHashBuffer.toString('base64');

  if (debug) {
    logger.debug('[Signature Debug] Erwarteter Hash (Hex):', expectedHashHex);
    logger.debug('[Signature Debug] Erwarteter Hash (Base64):', expectedHashBase64);
    logger.debug('[Signature Debug] Erhaltener Signature:', signature);
    logger.debug('[Signature Debug] Signature Länge:', signature.length);
  }

  // Versuche Signatur zu dekodieren (Base64 oder Hex)
  try {
    // Versuche Base64 zu dekodieren
    try {
      const receivedHashBuffer = Buffer.from(signature, 'base64');
      if (receivedHashBuffer.length === 32) {
        // SHA256 = 32 bytes
        const isValid = crypto.timingSafeEqual(expectedHashBuffer, receivedHashBuffer);
        if (debug) {
          logger.debug(
            '[Signature Debug] Base64-Vergleich:',
            isValid ? 'ERFOLGREICH' : 'FEHLGESCHLAGEN'
          );
          logger.debug(
            '[Signature Debug] Erhaltener Hash (Base64, Hex):',
            receivedHashBuffer.toString('hex')
          );
        }
        return isValid;
      }
    } catch (e) {
      if (debug) {
        logger.debug('[Signature Debug] Base64-Dekodierung fehlgeschlagen:', (e as Error).message);
      }
    }

    // Versuche Hex zu dekodieren
    try {
      const receivedHashBuffer = Buffer.from(signature, 'hex');
      if (receivedHashBuffer.length === 32) {
        // SHA256 = 32 bytes
        const isValid = crypto.timingSafeEqual(expectedHashBuffer, receivedHashBuffer);
        if (debug) {
          logger.debug(
            '[Signature Debug] Hex-Vergleich:',
            isValid ? 'ERFOLGREICH' : 'FEHLGESCHLAGEN'
          );
          logger.debug('[Signature Debug] Erhaltener Hash (Hex):', signature);
        }
        return isValid;
      }
    } catch (e) {
      if (debug) {
        logger.debug('[Signature Debug] Hex-Dekodierung fehlgeschlagen:', (e as Error).message);
      }
    }

    // Fallback: Direkter String-Vergleich
    const isValid = expectedHashHex === signature || expectedHashBase64 === signature;
    if (debug) {
      logger.debug('[Signature Debug] String-Vergleich (Hex):', expectedHashHex === signature);
      logger.debug(
        '[Signature Debug] String-Vergleich (Base64):',
        expectedHashBase64 === signature
      );
      logger.debug('[Signature Debug] Fallback-Ergebnis:', isValid);
    }
    return isValid;
  } catch (error) {
    if (debug) {
      logger.debug('[Signature Debug] Fehler bei Validierung:', (error as Error).message);
    }
    // Fallback: Direkter String-Vergleich
    return expectedHashHex === signature || expectedHashBase64 === signature;
  }
}
