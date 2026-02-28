/**
 * Platform Settings Controller
 * 
 * Provides configuration status and health checks for platform administrators.
 */

import { Router, Request, Response } from 'express';
import { logger } from '../../../infrastructure/logging/logger';
import { authenticate } from '../../middleware';
import { PlatformConfigService } from '../../../infrastructure/config/platform-config.service';
// auth.mojo health check is done via direct fetch (no client needed)

const router: Router = Router();

// All routes require authentication (JWT via auth.mojo or API keys)
// Exception: /debug-token route - auth is checked inside the handler
router.use((req, res, next) => {
  if (req.path === '/debug-token') {
    // Skip auth for debug-token - we'll check it manually inside
    return next();
  }
  return authenticate(req, res, next);
});

/**
 * Configuration status interface
 */
interface ConfigStatus {
  key: string;
  label: string;
  configured: boolean;
  required: boolean;
  category: 'stripe' | 'clerk' | 'database' | 'general';
  hint?: string;
  value?: string; // Current value (masked for secrets)
  editable?: boolean; // Whether this config can be edited via UI
}

/**
 * Check if user is platform admin
 */
function checkPlatformAdmin(req: Request): boolean {
  const apiKeyInfo = (req as any).apiKeyInfo;
  const authType = (req as any).authType;
  const isPlatformAdmin = (req as any).isPlatformAdmin || false;
  const userId = (req as any).userId || (req as any).user?.id || 'unknown';
  
  logger.debug('Platform admin check', {
    authType,
    isPlatformAdmin,
    userId,
    hasApiKeyInfo: !!apiKeyInfo,
    apiKeyRole: apiKeyInfo?.role,
  });
  
  if (authType === 'api_key' && apiKeyInfo) {
    const isAdmin = apiKeyInfo.role === 'platform_admin' || !apiKeyInfo.tenant_id;
    logger.debug('Platform admin check (API key)', {
      isAdmin,
      role: apiKeyInfo.role,
      hasTenantId: !!apiKeyInfo.tenant_id,
    });
    return isAdmin;
  } else if (authType === 'clerk' || authType === 'auth_mojo' || authType === 'jwt') {
    logger.debug('Platform admin check (JWT)', {
      isPlatformAdmin,
      userId,
      authType,
    });
    
    if (!isPlatformAdmin) {
      logger.warn('Platform admin access denied', {
        userId,
        authType,
        reason: 'is_platform_admin claim missing or false in JWT token',
        hint: 'Make sure the user has is_platform_admin: true in Clerk public_metadata and the custom session claim is configured in Clerk dashboard',
      });
    }
    
    return isPlatformAdmin;
  }
  
  logger.warn('Platform admin check failed - unknown auth type', {
    authType,
    userId,
  });
  
  return false;
}

/**
 * Check if a value is configured (not empty, not default)
 */
function isConfigured(value: string | null | undefined, defaultValue?: string): boolean {
  if (!value) return false;
  if (defaultValue && value === defaultValue) return false;
  if (value === '***') return false; // Masked secret
  if (value.startsWith('sk_test_') || value.startsWith('pk_test_')) return true; // Test keys are valid
  if (value.length < 10) return false; // Too short to be a real key
  return true;
}

/**
 * GET /api/v1/platform/config-status
 * Returns the current configuration status for platform admins
 */
/**
 * UI-manageable configuration definitions
 * These are Application-Level Secrets that can be managed via the Platform Settings UI.
 * 
 * System-Level Secrets (Master Keys) like ENCRYPTION_KEY, API_KEY_SECRET, JWT_SECRET,
 * DB_PASSWORD, DATABASE_URL should NOT be managed via UI - they belong in .env only.
 */
const UI_MANAGEABLE_CONFIG_DEFINITIONS: Array<{
  key: string;
  label: string;
  category: 'stripe';
  is_secret: boolean;
  required: boolean;
  hint?: string;
  envKey?: string; // ENV variable name (if different from key)
  defaultValue?: string;
}> = [
  // Stripe Configuration (Application-Level)
  { key: 'STRIPE_SECRET_KEY', label: 'Stripe Secret Key', category: 'stripe', is_secret: true, required: true, hint: 'sk_live_... oder sk_test_...' },
  { key: 'STRIPE_PUBLISHABLE_KEY', label: 'Stripe Publishable Key', category: 'stripe', is_secret: false, required: true, hint: 'pk_live_... oder pk_test_...' },
  { key: 'STRIPE_WEBHOOK_SECRET', label: 'Stripe Webhook Secret', category: 'stripe', is_secret: true, required: true, hint: 'whsec_...' },
  { key: 'STRIPE_TEST_SECRET_KEY', label: 'Stripe Test Secret Key (Sandbox)', category: 'stripe', is_secret: true, required: false, hint: 'sk_test_... für Sandbox-Modus' },
  { key: 'STRIPE_TEST_WEBHOOK_SECRET', label: 'Stripe Test Webhook Secret (Sandbox)', category: 'stripe', is_secret: true, required: false, hint: 'whsec_... für Sandbox-Modus' },
];

/**
 * System-Level configuration definitions (read-only, for display only)
 * These should only be configured in .env, not via UI
 */
const SYSTEM_LEVEL_CONFIG_DEFINITIONS: Array<{
  key: string;
  label: string;
  category: 'database' | 'general';
  is_secret: boolean;
  required: boolean;
  hint?: string;
  envKey?: string;
  defaultValue?: string;
}> = [
  { key: 'DATABASE_URL', label: 'Database URL', category: 'database', is_secret: true, required: true, hint: 'postgresql://user:password@host:port/database' },
  { key: 'DB_PASSWORD', label: 'Database Password', category: 'database', is_secret: true, required: true, envKey: 'DB_PASSWORD', defaultValue: 'secret' },
  { key: 'API_KEY_SECRET', label: 'API Key Encryption Secret', category: 'general', is_secret: true, required: true, envKey: 'API_KEY_SECRET', defaultValue: 'your-secret-key' },
  { key: 'JWT_SECRET', label: 'JWT Secret', category: 'general', is_secret: true, required: true, envKey: 'JWT_SECRET', defaultValue: 'your-jwt-secret' },
  { key: 'ENCRYPTION_KEY', label: 'Encryption Key', category: 'general', is_secret: true, required: true, envKey: 'ENCRYPTION_KEY', defaultValue: 'your-encryption-key' },
];

// Combined for display purposes (read-only for system-level)
const CONFIG_DEFINITIONS = [
  ...UI_MANAGEABLE_CONFIG_DEFINITIONS,
  ...SYSTEM_LEVEL_CONFIG_DEFINITIONS,
];

router.get('/config-status', async (req: Request, res: Response) => {
  try {
    if (!checkPlatformAdmin(req)) {
      res.status(403).json({
        success: false,
        error: {
          message: 'Only platform administrators can access this endpoint',
          code: 'FORBIDDEN',
        },
      });
      return;
    }

    const isSandboxMode = process.env.SANDBOX_MODE === 'true' || process.env.SANDBOX_MODE === '1';
    
    // Get DB configs
    const dbConfigs = await PlatformConfigService.getAllConfigs();
    const dbConfigMap = new Map(dbConfigs.map(c => [c.key, c]));
    
    // Build config status
    // UI-manageable configs: DB takes precedence over ENV
    // System-level configs: Only ENV (read-only)
    const configStatus: ConfigStatus[] = await Promise.all(CONFIG_DEFINITIONS.map(async (def) => {
      const isUIManageable = UI_MANAGEABLE_CONFIG_DEFINITIONS.some(d => d.key === def.key);
      let value: string | null = null;
      
      if (isUIManageable) {
        // UI-manageable: Try DB first, then ENV
        const dbConfig = dbConfigMap.get(def.key);
        if (dbConfig) {
          value = dbConfig.value; // Already masked if secret
        } else {
          // Fallback to ENV
          const envKey = def.envKey || def.key;
          value = process.env[envKey] || null;
        }
      } else {
        // System-level: Only from ENV (not in DB)
        const envKey = def.envKey || def.key;
        value = process.env[envKey] || null;
      }
      
      return {
        key: def.key,
        label: def.label,
        configured: isConfigured(value, def.defaultValue),
        required: def.required,
        category: def.category,
        hint: def.hint,
        value: def.is_secret && value && value !== '***' ? '***' : value || undefined, // Mask secrets
        editable: isUIManageable, // Mark as editable in frontend
      };
    }));

    // Count configured vs required
    const requiredConfigs = configStatus.filter(c => c.required);
    const configuredRequired = requiredConfigs.filter(c => c.configured);
    
    res.status(200).json({
      success: true,
      data: {
        environment: process.env.NODE_ENV || 'development',
        sandboxMode: isSandboxMode,
        configStatus,
        summary: {
          total: configStatus.length,
          configured: configStatus.filter(c => c.configured).length,
          requiredTotal: requiredConfigs.length,
          requiredConfigured: configuredRequired.length,
          allRequiredConfigured: configuredRequired.length === requiredConfigs.length,
        },
      },
    });
  } catch (error: any) {
    logger.error('Error getting config status', { error: error.message });
    res.status(500).json({
      success: false,
      error: {
        message: 'Failed to get configuration status',
        code: 'INTERNAL_ERROR',
      },
    });
  }
});

/**
 * PUT /api/v1/platform/config-status
 * Update platform configuration values
 */
router.put('/config-status', async (req: Request, res: Response) => {
  try {
    if (!checkPlatformAdmin(req)) {
      res.status(403).json({
        success: false,
        error: {
          message: 'Only platform administrators can access this endpoint',
          code: 'FORBIDDEN',
        },
      });
      return;
    }

    const apiKeyInfo = (req as any).apiKeyInfo;
    // KISS: clerkUser wird nicht verwendet - entfernt (geht direkt über user)
    const user = (req as any).user;
    const changedBy = apiKeyInfo 
      ? `api_key:${apiKeyInfo.name || apiKeyInfo.id}`
      : user 
        ? `user:${user.id}`
        : 'system';
    const requestId = (req as any).requestId;

    const { configs } = req.body;

    if (!configs || !Array.isArray(configs)) {
      res.status(400).json({
        success: false,
        error: {
          message: 'configs array is required',
          code: 'VALIDATION_ERROR',
        },
      });
      return;
    }

    // Validate and update configs
    const updatedConfigs = await Promise.all(configs.map(async (config: { key: string; value: string }) => {
      const def = UI_MANAGEABLE_CONFIG_DEFINITIONS.find(d => d.key === config.key);
      if (!def) {
        // Check if it's a system-level config (not allowed)
        const systemDef = SYSTEM_LEVEL_CONFIG_DEFINITIONS.find(d => d.key === config.key);
        if (systemDef) {
          throw new Error(`Config key "${config.key}" is a system-level secret and cannot be managed via UI. Please configure it in .env file.`);
        }
        throw new Error(`Unknown config key: ${config.key}`);
      }

      return PlatformConfigService.setConfig(
        config.key,
        config.value,
        {
          category: def.category,
          is_secret: def.is_secret,
          required: def.required,
          label: def.label,
          hint: def.hint,
        },
        changedBy,
        requestId
      );
    }));

    res.status(200).json({
      success: true,
      message: 'Configuration updated successfully',
      data: {
        configs: updatedConfigs,
      },
    });
  } catch (error: any) {
    logger.error('Error updating platform config', { error: error.message });
    res.status(500).json({
      success: false,
      error: {
        message: error.message || 'Failed to update configuration',
        code: 'INTERNAL_ERROR',
      },
    });
  }
});

/**
 * GET /api/v1/platform/health
 * Returns health check status for all services
 */
router.get('/health', async (req: Request, res: Response) => {
  try {
    if (!checkPlatformAdmin(req)) {
      res.status(403).json({
        success: false,
        error: {
          message: 'Only platform administrators can access this endpoint',
          code: 'FORBIDDEN',
        },
      });
      return;
    }

    const checks: { service: string; status: 'ok' | 'error' | 'warning'; message?: string }[] = [];

    // Database check
    try {
      const { db } = await import('../../../infrastructure/database/connection');
      await db.raw('SELECT 1');
      checks.push({ service: 'database', status: 'ok' });
    } catch (error: any) {
      checks.push({ service: 'database', status: 'error', message: error.message });
    }

    // Stripe check
    const stripeKey = process.env.SANDBOX_MODE === 'true' 
      ? process.env.STRIPE_TEST_SECRET_KEY 
      : process.env.STRIPE_SECRET_KEY;
    
    if (stripeKey) {
      try {
        const Stripe = (await import('stripe')).default;
        const stripe = new Stripe(stripeKey);
        await stripe.balance.retrieve();
        checks.push({ service: 'stripe', status: 'ok' });
      } catch (error: any) {
        checks.push({ service: 'stripe', status: 'error', message: error.message });
      }
    } else {
      checks.push({ service: 'stripe', status: 'warning', message: 'Stripe key not configured' });
    }

    // auth.mojo check
    try {
      const authApiUrl = process.env.AUTH_API_URL || 'http://localhost:3010/api/v1';
      const healthUrl = authApiUrl.replace('/api/v1', '') + '/health';
      const response = await fetch(healthUrl, { method: 'GET' });
      const isHealthy = response.ok;
      checks.push({ 
        service: 'auth.mojo', 
        status: isHealthy ? 'ok' : 'error',
        message: isHealthy ? undefined : 'auth.mojo service unavailable'
      });
    } catch (error: any) {
      checks.push({ 
        service: 'auth.mojo', 
        status: 'error',
        message: error.message || 'auth.mojo check failed'
      });
    }

    const allOk = checks.every(c => c.status === 'ok');
    const hasErrors = checks.some(c => c.status === 'error');

    res.status(200).json({
      success: true,
      data: {
        status: hasErrors ? 'unhealthy' : allOk ? 'healthy' : 'degraded',
        checks,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error: any) {
    logger.error('Error running health checks', { error: error.message });
    res.status(500).json({
      success: false,
      error: {
        message: 'Failed to run health checks',
        code: 'INTERNAL_ERROR',
      },
    });
  }
});

/**
 * GET /api/v1/platform/settings
 * Returns platform configuration (read-only, no secrets) - identical to account.mojo
 */
router.get('/settings', async (req: Request, res: Response) => {
  try {
    if (!checkPlatformAdmin(req)) {
      const authType = (req as any).authType;
      const userId = (req as any).userId || (req as any).user?.id || 'unknown';
      
      logger.warn('Access denied to /platform/settings', {
        userId,
        authType,
        endpoint: '/platform/settings',
      });
      
      res.status(403).json({
        success: false,
        error: {
          message: 'Only platform administrators can access this endpoint',
          code: 'FORBIDDEN',
          hint: authType === 'clerk' || authType === 'jwt' 
            ? 'Make sure the user has is_platform_admin: true in Clerk public_metadata and the custom session claim "is_platform_admin" is configured in Clerk dashboard (Sessions → Customize session token)'
            : 'Use an API key with platform_admin role',
        },
      });
      return;
    }

    // Check database connection
    let databaseStatus: 'up' | 'down' = 'down';
    let databaseName = 'unknown';
    let dbHost = 'unknown';
    let dbPort = 'unknown';
    
    try {
      const { db } = await import('../../../infrastructure/database/connection');
      await db.raw('SELECT 1');
      databaseStatus = 'up';
      
      // Extract database info from DATABASE_URL or env vars
      const dbUrl = process.env.DATABASE_URL || '';
      const dbMatch = dbUrl.match(/\/\/([^:]+):([^@]+)@([^:]+):(\d+)\/(.+)$/);
      if (dbMatch) {
        dbHost = dbMatch[3];
        dbPort = dbMatch[4];
        databaseName = dbMatch[5];
      } else {
        // Fallback to individual env vars
        dbHost = process.env.DB_HOST || 'unknown';
        dbPort = process.env.DB_PORT || '5432';
        databaseName = process.env.DB_NAME || 'unknown';
      }
    } catch (error) {
      databaseStatus = 'down';
    }

    // Check if secrets are using dev defaults (security warning)
    const isProduction = process.env.NODE_ENV === 'production';
    const warnings: string[] = [];
    
    if (isProduction) {
      const devDefaults = [
        { key: 'WEBHOOK_SECRET', value: process.env.WEBHOOK_SECRET, default: 'dev-webhook-secret' },
        { key: 'INTERNAL_API_SECRET', value: process.env.INTERNAL_API_SECRET, default: 'dev-internal-api-secret' },
      ];
      
      devDefaults.forEach(({ key, value, default: defaultValue }) => {
        if (value === defaultValue) {
          warnings.push(`${key} uses dev default`);
        }
      });
      
      if (process.env.SANDBOX_MODE === 'true') {
        warnings.push('SANDBOX_MODE is enabled in production');
      }
    }

    const settings = {
      system: {
        version: process.env.npm_package_version || '1.0.0',
        nodeVersion: process.version,
        uptime: process.uptime(),
        nodeEnv: process.env.NODE_ENV || 'development',
        host: process.env.HOST || '0.0.0.0',
        port: parseInt(process.env.PORT || '3000', 10),
      },
      environment: {
        frontendUrl: process.env.FRONTEND_URL || process.env.NEXT_PUBLIC_FRONTEND_URL || 'http://localhost:3000',
        mockMode: process.env.SANDBOX_MODE === 'true',
        mockModeWarning: isProduction && process.env.SANDBOX_MODE === 'true',
      },
      database: {
        status: databaseStatus,
        host: dbHost,
        port: dbPort,
        name: databaseName,
        urlMasked: `postgresql://***@${dbHost}:${dbPort}/${databaseName}`,
      },
      services: {
        auth: {
          url: process.env.AUTH_API_URL || 'https://auth.mojo-institut.de/api/v1',
          configured: !!process.env.AUTH_API_URL && !process.env.AUTH_API_URL.includes('localhost'),
        },
        stripe: {
          url: 'https://api.stripe.com',
          apiKeyConfigured: !!(process.env.STRIPE_SECRET_KEY || process.env.STRIPE_TEST_SECRET_KEY),
        },
        email: {
          resendApiKeyConfigured: !!process.env.RESEND_API_KEY,
          fromAddress: process.env.EMAIL_FROM || process.env.FROM_EMAIL || 'noreply@mojo-institut.de',
        },
      },
      server: {
        rateLimit: {
          max: 200, // payments.mojo has higher limits
          timeWindow: '1 minute',
        },
        compression: {
          enabled: true,
          threshold: 1024,
        },
        security: {
          helmet: true,
          csp: false,
        },
        cors: {
          origins: process.env.CORS_ORIGIN?.split(',').filter(Boolean) || [process.env.FRONTEND_URL || 'http://localhost:3000'],
        },
      },
      webhooks: {
        stripe: {
          configured: !!process.env.STRIPE_WEBHOOK_SECRET && process.env.STRIPE_WEBHOOK_SECRET !== 'whsec_dev',
          usingDevDefault: process.env.STRIPE_WEBHOOK_SECRET === 'whsec_dev',
        },
        internalApi: {
          configured: !!process.env.INTERNAL_API_SECRET && process.env.INTERNAL_API_SECRET !== 'dev-internal-api-secret',
          usingDevDefault: process.env.INTERNAL_API_SECRET === 'dev-internal-api-secret',
        },
      },
      features: {
        sandboxMode: process.env.SANDBOX_MODE === 'true',
        mockExternalServices: false, // payments.mojo doesn't use mock mode
        registrationOpen: process.env.REGISTRATION_OPEN !== 'false', // Default: true, set to 'false' to close
        waitlistEnabled: process.env.WAITLIST_ENABLED !== 'false', // Default: true, set to 'false' to disable
      },
      warnings,
    };

    res.status(200).json({
      success: true,
      data: settings,
    });
  } catch (error: any) {
    logger.error('Error getting platform settings', { error: error.message });
    res.status(500).json({
      success: false,
      error: {
        message: 'Failed to get platform settings',
        code: 'INTERNAL_ERROR',
      },
    });
  }
});

/**
 * GET /api/v1/platform/debug-token
 * Debug endpoint to inspect token payload (development only)
 * WARNING: Only use in development, remove in production!
 */
router.get('/debug-token', async (req: Request, res: Response) => {
  try {
    // Only allow in development
    if (process.env.NODE_ENV === 'production') {
      res.status(403).json({
        success: false,
        error: {
          message: 'Debug endpoint not available in production',
          code: 'FORBIDDEN',
        },
      });
      return;
    }

    // Try to authenticate the request manually
    // Import auth middleware dynamically to avoid circular dependency
    const { auth } = await import('../../middleware/unified-auth.middleware');
    
    // Wrap in a promise to handle the middleware
    await new Promise<void>((resolve, reject) => {
      auth({ optional: true })(req, res, (err?: any) => {
        if (err) reject(err);
        else resolve();
      });
    });

    const authType = (req as any).authType;
    const userId = (req as any).userId || (req as any).user?.id || 'unknown';
    const isPlatformAdmin = (req as any).isPlatformAdmin || false;
    const apiKeyInfo = (req as any).apiKeyInfo;

    // Try to decode token if it's a JWT
    let tokenPayload: any = null;
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (token && token.split('.').length === 3) {
      try {
        const payloadPart = token.split('.')[1];
        const decoded = Buffer.from(payloadPart, 'base64url').toString();
        tokenPayload = JSON.parse(decoded);
      } catch (error: any) {
        logger.warn('Failed to decode token', { error: error.message });
      }
    }

    res.status(200).json({
      success: true,
      data: {
        authType,
        userId,
        isPlatformAdmin,
        hasApiKeyInfo: !!apiKeyInfo,
        apiKeyRole: apiKeyInfo?.role,
        tokenPayload: tokenPayload ? {
          // Only include safe fields
          sub: tokenPayload.sub,
          exp: tokenPayload.exp,
          iat: tokenPayload.iat,
          is_platform_admin: tokenPayload.is_platform_admin,
          has_is_platform_admin: 'is_platform_admin' in (tokenPayload || {}),
          email: tokenPayload.email,
          allClaims: Object.keys(tokenPayload || {}),
        } : null,
        requestInfo: {
          authType,
          isPlatformAdmin,
          checkPlatformAdminResult: checkPlatformAdmin(req),
        },
        hint: 'is_platform_admin is read from Clerk publicMetadata, not from token payload. Make sure the user has is_platform_admin: true in Clerk public_metadata.',
      },
    });
  } catch (error: any) {
    logger.error('Error in debug-token endpoint', { error: error.message });
    res.status(500).json({
      success: false,
      error: {
        message: 'Failed to get debug token info',
        code: 'INTERNAL_ERROR',
        details: error.message,
      },
    });
  }
});

export const platformController: Router = router;

