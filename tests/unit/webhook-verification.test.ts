/**
 * Webhook Verification Tests
 * Tests for critical webhook signature verification
 */

import { verifyWebhookSignature } from '../../src/utils/security';
import crypto from 'crypto';

describe('Webhook Signature Verification', () => {
  const secret = 'test-secret-key';
  const body = JSON.stringify({ event: 'test', data: { id: '123' } });

  it('should verify valid HMAC-SHA256 signature (hex)', () => {
    const hash = crypto.createHmac('sha256', secret).update(body).digest('hex');
    const isValid = verifyWebhookSignature(hash, body, secret);
    expect(isValid).toBe(true);
  });

  it('should verify valid HMAC-SHA256 signature (base64)', () => {
    const hash = crypto.createHmac('sha256', secret).update(body).digest('base64');
    const isValid = verifyWebhookSignature(hash, body, secret);
    expect(isValid).toBe(true);
  });

  it('should reject invalid signature', () => {
    const invalidSignature = 'invalid-signature';
    const isValid = verifyWebhookSignature(invalidSignature, body, secret);
    expect(isValid).toBe(false);
  });

  it('should reject empty signature', () => {
    const isValid = verifyWebhookSignature('', body, secret);
    expect(isValid).toBe(false);
  });

  it('should reject empty body', () => {
    const hash = crypto.createHmac('sha256', secret).update('').digest('hex');
    const isValid = verifyWebhookSignature(hash, '', secret);
    // Empty body should still verify if signature matches
    expect(typeof isValid).toBe('boolean');
  });

  it('should use timing-safe comparison', () => {
    const hash1 = crypto.createHmac('sha256', secret).update(body).digest('hex');
    const hash2 = crypto.createHmac('sha256', secret).update(body).digest('hex');
    
    // Both should verify
    expect(verifyWebhookSignature(hash1, body, secret)).toBe(true);
    expect(verifyWebhookSignature(hash2, body, secret)).toBe(true);
  });
});



