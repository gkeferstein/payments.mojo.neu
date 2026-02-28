/**
 * Vereinfachter API Client
 * KISS: Nur echte API-Calls, keine Mock-Daten
 */

import { logger } from './logger';

// Global token getter function (set by AppContext)
let globalTokenGetter: (() => Promise<string | null>) | null = null;

// Global tenant ID getter (set by AppContext)
let globalTenantIdGetter: (() => string | null) | null = null;

/**
 * Set the global token getter function
 */
export function setTokenGetter(getter: () => Promise<string | null>) {
  globalTokenGetter = getter;
}

/**
 * Clear the global token getter (on logout)
 */
export function clearTokenGetter() {
  globalTokenGetter = null;
}

/**
 * Set the global tenant ID getter function
 */
export function setTenantIdGetter(getter: () => string | null) {
  globalTenantIdGetter = getter;
}

/**
 * Clear the global tenant ID getter
 */
export function clearTenantIdGetter() {
  globalTenantIdGetter = null;
}

// API Base URL - Use relative URLs for production (routed via Traefik), absolute for localhost
export const getApiBase = (): string => {
  try {
    const loc = (globalThis as { window?: { location?: { hostname?: string; pathname?: string } } }).window?.location;
    if (loc) {
      const host = loc.hostname || '';
      const pathname = loc.pathname || '';
      
      // Check if we're on a non-local host
      if (host && host !== 'localhost' && host !== '127.0.0.1' && !host.match(/^(192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[01])\.)/)) {
        // Check if we're under /payments.mojo/ path (nginx proxy setup)
        if (pathname.startsWith('/payments.mojo')) {
          return '/payments.mojo/api/v1';
        }
        return '/api/v1';
      }
    }
  } catch {
    // Ignore errors when accessing window in SSR context
  }
  return 'http://localhost:3000/api/v1';
};

interface ApiOptions extends RequestInit {
  params?: Record<string, string | number | boolean | undefined>;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public data?: unknown
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const REQUEST_TIMEOUT = 30000;

/**
 * Simple retry logic - only retry on network errors, not on 4xx errors
 */
async function fetchWithRetry(url: string, options: RequestInit, maxRetries = 2): Promise<Response> {
  let lastError: Error | null = null;
  
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);
      
      const response = await fetch(url, { ...options, signal: controller.signal });
      clearTimeout(timeoutId);
      
      // Don't retry on 4xx errors (client errors) - they won't succeed on retry
      if (response.status >= 400 && response.status < 500) {
        return response;
      }
      
      // Success or server error (5xx) - return response (we'll handle errors later)
      if (response.ok || attempt === maxRetries) {
        return response;
      }
      
      // Retry on 5xx errors with exponential backoff
      const delay = Math.min(1000 * Math.pow(2, attempt), 5000);
      logger.warn('API request failed, retrying...', 'api', { attempt, delay, status: response.status });
      await new Promise(resolve => setTimeout(resolve, delay));
      
    } catch (error: unknown) {
      lastError = error as Error;
      
      // Network errors - retry
      if ((error as Error).name === 'AbortError') {
        if (attempt === maxRetries) {
          throw new ApiError('Request timeout', 0, { code: 'TIMEOUT' });
        }
        const delay = Math.min(1000 * Math.pow(2, attempt), 5000);
        await new Promise(resolve => setTimeout(resolve, delay));
        continue;
      }
      
      // Other errors - throw immediately
      if (attempt === maxRetries) {
        throw error;
      }
      
      const delay = Math.min(1000 * Math.pow(2, attempt), 5000);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  
  throw lastError || new ApiError('Request failed after retries', 0);
}

async function fetchWithAuth(endpoint: string, options: ApiOptions = {}): Promise<Response> {
  const headers = new Headers({
    'Content-Type': 'application/json',
    Accept: 'application/json',
  });
  
  // Check if Authorization header is already provided
  const providedHeaders = options.headers as Record<string, string> | undefined;
  if (providedHeaders?.Authorization) {
    headers.set('Authorization', providedHeaders.Authorization);
  } else {
    // Try to get token from global token getter
    if (globalTokenGetter) {
      try {
        const token = await globalTokenGetter();
        if (token) {
          headers.set('Authorization', `Bearer ${token}`);
        } else {
          logger.warn('No token from global getter', 'api', { endpoint });
        }
      } catch (e) {
        logger.warn('Failed to get token from global getter', 'api', { error: e, endpoint });
      }
    } else {
      logger.warn('No global token getter set', 'api', { endpoint });
    }
  }
  
  // Add any other provided headers
  if (providedHeaders) {
    Object.entries(providedHeaders).forEach(([key, value]) => {
      if (key !== 'Authorization') {
        headers.set(key, value);
      }
    });
  }

  // Add tenant ID header if available (for multi-tenancy)
  if (!headers.has('X-Tenant-Id') && globalTenantIdGetter) {
    const tenantId = globalTenantIdGetter();
    if (tenantId && tenantId !== 'platform') {
      headers.set('X-Tenant-Id', tenantId);
    }
  }

  const apiBase = getApiBase();
  let url = endpoint.startsWith('http') ? endpoint : `${apiBase}/${endpoint.replace(/^\//, '')}`;
  
  if (options.params) {
    const searchParams = new URLSearchParams();
    Object.entries(options.params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) searchParams.append(key, String(value));
    });
    const queryString = searchParams.toString();
    if (queryString) url += `?${queryString}`;
  }

  // Extract options without headers to avoid conflicts
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { headers: _, ...optionsWithoutHeaders } = options;
  
  try {
    // Use the headers we created (with Authorization, etc.) instead of the original options.headers
    const response = await fetchWithRetry(url, { ...optionsWithoutHeaders, headers });
    
    if (!response.ok) {
      let errorData;
      try {
        errorData = await response.json();
      } catch {
        errorData = { message: response.statusText };
      }
      
      // Don't log expected errors (reduces noise)
      const errorCode = errorData?.error?.code;
      const expected404Errors = ['NO_STRIPE_ACCOUNT', 'SETUP_REQUIRED', 'TENANT_NOT_FOUND'];
      const expected403Errors = ['FORBIDDEN']; // Platform admin access denied
      
      if (response.status === 404 && expected404Errors.includes(errorCode)) {
        // Expected 404 - don't log
      } else if (response.status === 403 && expected403Errors.includes(errorCode)) {
        // Expected 403 (e.g., platform admin access denied) - don't log as error
      } else {
        logger.error('API request failed', 'api', {
          status: response.status,
          endpoint,
          error: errorData.error?.message || errorData.message,
        });
      }
      
      throw new ApiError(
        errorData.error?.message || errorData.message || 'API request failed',
        response.status,
        errorData
      );
    }
    
    return response;
  } catch (error: unknown) {
    const err = error as Error & { name?: string; message?: string };
    
    if (error instanceof ApiError) {
      throw error;
    }
    
    // Network errors
    if (err.name === 'AbortError' || err.message?.includes('timeout')) {
      throw new ApiError('Network timeout', 0, { code: 'NETWORK_ERROR', originalError: err.message });
    }
    
    throw new ApiError(err.message || 'Network error', 0, { code: 'NETWORK_ERROR', originalError: err.message });
  }
}

export const api = {
  get: async <T = unknown>(endpoint: string, options?: ApiOptions): Promise<T> => {
    const response = await fetchWithAuth(endpoint, { ...options, method: 'GET' });
    const json = await response.json();
    return json.data || json;
  },

  post: async <T = unknown>(endpoint: string, data?: unknown, options?: ApiOptions): Promise<T> => {
    const response = await fetchWithAuth(endpoint, {
      ...options,
      method: 'POST',
      body: data ? JSON.stringify(data) : undefined,
    });
    const json = await response.json();
    return json.data || json;
  },

  put: async <T = unknown>(endpoint: string, data?: unknown, options?: ApiOptions): Promise<T> => {
    const response = await fetchWithAuth(endpoint, {
      ...options,
      method: 'PUT',
      body: data ? JSON.stringify(data) : undefined,
    });
    const json = await response.json();
    return json.data || json;
  },

  patch: async <T = unknown>(endpoint: string, data?: unknown, options?: ApiOptions): Promise<T> => {
    const response = await fetchWithAuth(endpoint, {
      ...options,
      method: 'PATCH',
      body: data ? JSON.stringify(data) : undefined,
    });
    const json = await response.json();
    return json.data || json;
  },

  delete: async <T = unknown>(endpoint: string, options?: ApiOptions): Promise<T> => {
    const response = await fetchWithAuth(endpoint, { ...options, method: 'DELETE' });
    if (response.status === 204 || response.headers.get('content-length') === '0') return {} as T;
    const json = await response.json();
    return json.data || json;
  },

  /**
   * Get blob response (for file downloads like PDFs)
   */
  getBlob: async (endpoint: string, options?: ApiOptions): Promise<Blob> => {
    const response = await fetchWithAuth(endpoint, { ...options, method: 'GET' });
    return response.blob();
  },
};

// Self-Help API Functions
export async function diagnoseQuery(query: string): Promise<import('@/types').DiagnosisResult> {
  const response = await fetchWithAuth('/self-help/diagnose/query', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query }),
  });

  if (!response.ok) {
    throw new ApiError('Diagnose query failed', response.status);
  }

  return response.json();
}

export async function diagnoseOrder(orderId: string): Promise<import('@/types').DiagnosisResult> {
  const response = await fetchWithAuth(`/self-help/diagnose/order/${orderId}`);

  if (!response.ok) {
    throw new ApiError('Order diagnosis failed', response.status);
  }

  return response.json();
}

export async function diagnoseInvoice(invoiceId: string): Promise<import('@/types').DiagnosisResult> {
  const response = await fetchWithAuth(`/self-help/diagnose/invoice/${invoiceId}`);

  if (!response.ok) {
    throw new ApiError('Invoice diagnosis failed', response.status);
  }

  return response.json();
}

// Platform Admin API Functions
export async function getPlatformSettings(): Promise<{
  system: {
    version: string;
    nodeVersion: string;
    uptime: number;
    nodeEnv: string;
    host: string;
    port: number;
  };
  environment: {
    frontendUrl: string;
    mockMode: boolean;
    mockModeWarning: boolean;
  };
  database: {
    status: 'up' | 'down';
    host: string;
    port: string;
    name: string;
    urlMasked: string;
  };
  services: {
    auth: {
      url: string;
      configured: boolean;
    };
    stripe: {
      url: string;
      apiKeyConfigured: boolean;
    };
    email: {
      resendApiKeyConfigured: boolean;
      fromAddress: string;
    };
  };
  server: {
    rateLimit: {
      max: number;
      timeWindow: string;
    };
    compression: {
      enabled: boolean;
      threshold: number;
    };
    security: {
      helmet: boolean;
      csp: boolean;
    };
    cors: {
      origins: string[];
    };
  };
  webhooks: {
    stripe: {
      configured: boolean;
      usingDevDefault: boolean;
    };
    internalApi: {
      configured: boolean;
      usingDevDefault: boolean;
    };
  };
  features: {
    sandboxMode: boolean;
    mockExternalServices: boolean;
    registrationOpen?: boolean;
    waitlistEnabled?: boolean;
  };
  warnings: string[];
}> {
  return api.get('/platform/settings');
}
