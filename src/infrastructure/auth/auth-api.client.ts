/**
 * Auth.mojo API Client
 * 
 * NOTE: Most functions removed - user data now comes directly from Clerk Token.
 * Only lookupUser remains for internal service-to-service communication if needed.
 * 
 * Account data (firstName, lastName, avatar) comes from Clerk Token.
 * Organizations come from Clerk Organizations API.
 */

// ================================
// Configuration
// ================================

// NOTE: AUTH_TIMEOUT_MS and AUTH_RETRY_ATTEMPTS removed as they were only used by unused fetchWithRetry function

// ================================
// Types (matching auth.mojo API)
// ================================

export interface AuthUser {
  id: string;
  clerkUserId: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  avatarUrl: string | null;
}

export interface AuthTenant {
  id: string;
  slug: string;
  name: string;
  clerkOrgId: string | null;
  isPersonal: boolean;
  role: 'owner' | 'admin' | 'member';
  status: 'active' | 'pending' | 'suspended';
}

export interface AccountResponse {
  success: boolean;
  data: {
    id: string;
    clerkUserId: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
    phone: string | null;
    avatarUrl: string | null;
    isPlatformAdmin: boolean;
    tenants: AuthTenant[];
    activeTenant: AuthTenant | null;
    billingAddress?: any;
    preferences?: any;
  };
}

export interface EntitlementsResponse {
  success: boolean;
  entitlements: string[];
}

export interface LookupUserResponse {
  found: boolean;
  user: AuthUser | null;
  tenants: AuthTenant[];
}

// ================================
// API Functions
// ================================

// NOTE: getAccount, getEntitlements, and lookupUser removed
// User data now comes directly from Clerk Token and Organizations API
// If internal user lookup is needed in the future, it can be added back
