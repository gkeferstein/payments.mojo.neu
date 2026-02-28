/**
 * Auth Utilities - KISS Version
 * 
 * URL-Helper für auth.mojo und JWT-Utilities.
 * Token-Management ist in api.ts (Single Source of Truth).
 */

// ================================
// Auth.mojo URL Helpers
// ================================

/**
 * Get auth.mojo Frontend URL
 */
export function getAuthMojoUrl(): string {
  if (typeof process !== 'undefined' && process.env?.NEXT_PUBLIC_AUTH_MOJO_WEB_URL) {
    return process.env.NEXT_PUBLIC_AUTH_MOJO_WEB_URL;
  }
  
  if (typeof window !== 'undefined' && window.location && 
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    return 'http://localhost:3011';
  }
  
  return 'https://auth.mojo-institut.de';
}

/**
 * Get auth.mojo API URL
 */
export function getAuthMojoApiUrl(): string {
  if (process.env.NEXT_PUBLIC_AUTH_MOJO_API_URL) {
    return process.env.NEXT_PUBLIC_AUTH_MOJO_API_URL;
  }
  
  if (typeof window !== 'undefined' && window.location && 
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    return 'http://localhost:3010';
  }
  
  return 'https://auth.mojo-institut.de';
}

// Aliases für Backwards-Kompatibilität
export const getAuthApiUrl = getAuthMojoApiUrl;
export const getAuthWebUrl = getAuthMojoUrl;
export const getAuthMojoLoginUrl = getAuthMojoUrl;
export const getAuthMojoUrlServer = getAuthMojoUrl;

// ================================
// JWT Utilities (für Debugging)
// ================================

export interface JwtPayload {
  sub?: string;
  exp?: number;
  iat?: number;
  iss?: string;
  aud?: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  imageUrl?: string;
  orgId?: string;
  orgSlug?: string;
  is_platform_admin?: boolean;
  [key: string]: unknown;
}

/**
 * Parse JWT payload without signature verification
 */
export function parseJwtPayload(token: string): JwtPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    let decoded: string;
    
    if (typeof Buffer !== 'undefined') {
      decoded = Buffer.from(base64, 'base64').toString('utf8');
    } else if (typeof atob !== 'undefined') {
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      decoded = new TextDecoder('utf-8').decode(bytes);
    } else {
      return null;
    }
    
    return JSON.parse(decoded) as JwtPayload;
  } catch {
    return null;
  }
}

/**
 * Check if token is valid JWT format and not expired
 */
export function isValidJwtToken(token: string | undefined | null, bufferSeconds = 30): boolean {
  if (!token || typeof token !== 'string') return false;
  
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  
  try {
    const payload = parseJwtPayload(token);
    if (!payload) return false;
    
    if (payload.exp) {
      const expiresAt = payload.exp * 1000;
      const bufferMs = bufferSeconds * 1000;
      if (expiresAt < (Date.now() + bufferMs)) {
        return false;
      }
    }
    
    return true;
  } catch {
    return false;
  }
}

/**
 * Check if token looks like a JWT
 */
export function isJwtFormat(token: string | undefined | null): boolean {
  if (!token || typeof token !== 'string') return false;
  return token.split('.').length === 3;
}

/**
 * Read is_platform_admin from JWT token
 */
export function isPlatformAdminFromToken(token?: string | null): boolean {
  if (!token) return false;
  const payload = parseJwtPayload(token);
  return payload?.is_platform_admin === true;
}
