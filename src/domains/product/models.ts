/**
 * Product Domain Models
 * KISS: Alle Product-bezogenen Types in einer Datei
 */

// ============================================================================
// ENUMS
// ============================================================================

export enum ProductStatus {
  DRAFT = 'draft',
  ACTIVE = 'active',
  ARCHIVED = 'archived',
}

export enum ProductType {
  ONE_TIME = 'one_time',
  SUBSCRIPTION = 'subscription',
}

export enum BillingInterval {
  MONTH = 'month',
  YEAR = 'year',
}

export enum ProductCategory {
  PHYSICAL = 'physical',
  DIGITAL = 'digital',
  SERVICE = 'service',
}

export enum ResourceType {
  COURSE = 'course',
  MEMBERSHIP = 'membership',
  BUNDLE = 'bundle',
  SERVICE = 'service',
  FEATURE = 'feature',
  APP_ACCESS = 'app_access',
}

// ============================================================================
// ENUM VALUES (for validation)
// ============================================================================

export const ProductStatusValues = Object.values(ProductStatus);
export const ProductTypeValues = Object.values(ProductType);
export const BillingIntervalValues = Object.values(BillingInterval);
export const ProductCategoryValues = Object.values(ProductCategory);
export const ResourceTypeValues = Object.values(ResourceType);

// ============================================================================
// APP ENTITLEMENTS
// ============================================================================

export const APP_ENTITLEMENT_IDS = {
  POS: 'app:pos',
  PAYMENTS: 'app:payments',
  KONTAKTE: 'app:kontakte',
  CHECKIN: 'app:checkin',
  CONNECT: 'app:connect',
  MAILER: 'app:mailer',
  DESIGN: 'app:design',
} as const;

export const APP_RESOURCE_TO_NAV_ENTITLEMENT: Record<string, string> = {
  'app:pos': 'pos:access',
  'app:payments': 'payments:admin',
  'app:kontakte': 'kontakte:admin',
  'app:checkin': 'checkin:access',
  'app:connect': 'connect:admin',
  'app:mailer': 'mailer:admin',
  'app:design': 'platform:developer',
};

export const APP_RESOURCE_IDS = Object.values(APP_ENTITLEMENT_IDS);

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

export function requiresAppleInAppPurchase(category: ProductCategory): boolean {
  return category === ProductCategory.DIGITAL;
}

export function isExemptFromAppleCommission(category: ProductCategory): boolean {
  return category === ProductCategory.PHYSICAL || category === ProductCategory.SERVICE;
}

// ============================================================================
// PRODUCT INTERFACES
// ============================================================================

export interface Product {
  id: string;
  tenant_id: string | null;
  name: string;
  description: string | null;
  sku: string | null;
  stripe_product_id: string | null;
  stripe_price_id: string | null;
  product_type: ProductType;
  product_category: ProductCategory;
  billing_interval: BillingInterval | null;
  price: number;
  currency: string;
  status: ProductStatus;
  metadata: Record<string, any>;
  created_at: Date;
  updated_at: Date;
}

export interface CreateProductInput {
  tenant_id?: string | null;
  name: string;
  description?: string;
  sku?: string;
  stripe_product_id?: string;
  stripe_price_id?: string;
  product_type?: ProductType;
  product_category?: ProductCategory;
  billing_interval?: BillingInterval;
  price: number;
  currency?: string;
  status?: ProductStatus;
  metadata?: Record<string, any>;
}

export interface UpdateProductInput {
  name?: string;
  description?: string;
  sku?: string;
  stripe_product_id?: string;
  stripe_price_id?: string;
  product_type?: ProductType;
  product_category?: ProductCategory;
  billing_interval?: BillingInterval | null;
  price?: number;
  currency?: string;
  status?: ProductStatus;
  metadata?: Record<string, any>;
}

export interface ProductFilterOptions {
  tenant_id?: string | null;
  status?: ProductStatus;
  product_type?: ProductType;
  product_category?: ProductCategory;
  limit?: number;
  offset?: number;
}

// ============================================================================
// PRODUCT ENTITLEMENT INTERFACES
// ============================================================================

export interface ProductEntitlement {
  id: string;
  product_id: string;
  resource_type: ResourceType;
  resource_id: string;
  duration_days: number | null;
  quantity: number;
  metadata: Record<string, any>;
  created_at: Date;
  updated_at: Date;
}

export interface CreateProductEntitlementInput {
  product_id: string;
  resource_type: ResourceType;
  resource_id: string;
  duration_days?: number | null;
  quantity?: number;
  metadata?: Record<string, any>;
}

export interface UpdateProductEntitlementInput {
  resource_type?: ResourceType;
  resource_id?: string;
  duration_days?: number | null;
  quantity?: number;
  metadata?: Record<string, any>;
}

export interface ProductWithEntitlements {
  product_id: string;
  entitlements: ProductEntitlement[];
}
