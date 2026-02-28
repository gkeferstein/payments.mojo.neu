/**
 * Apple App Store Compliance Utilities
 * Helper functions for determining Apple App Store requirements based on product category
 */

import { requiresAppleInAppPurchase, isExemptFromAppleCommission, Product } from '../models';

/**
 * Check if a product requires Apple In-App Purchase
 * Digital products require Apple IAP or external payment links
 */
export function productRequiresAppleIAP(product: Product): boolean {
  return requiresAppleInAppPurchase(product.product_category);
}

/**
 * Check if a product is exempt from Apple App Store commission
 * Physical goods and services are exempt (0% commission)
 */
export function productIsExemptFromAppleCommission(product: Product): boolean {
  return isExemptFromAppleCommission(product.product_category);
}

/**
 * Get Apple App Store compliance information for a product
 */
export function getAppleComplianceInfo(product: Product): {
  requiresIAP: boolean;
  exemptFromCommission: boolean;
  commissionRate: number;
  recommendedPaymentMethod: 'stripe_connect' | 'apple_iap' | 'external_link';
} {
  const requiresIAP = productRequiresAppleIAP(product);
  const exemptFromCommission = productIsExemptFromAppleCommission(product);

  let recommendedPaymentMethod: 'stripe_connect' | 'apple_iap' | 'external_link';
  if (exemptFromCommission) {
    recommendedPaymentMethod = 'stripe_connect';
  } else if (requiresIAP) {
    // For digital products, can use Apple IAP or external links (since 2025)
    recommendedPaymentMethod = 'external_link'; // Prefer external links to avoid 30% commission
  } else {
    recommendedPaymentMethod = 'stripe_connect';
  }

  return {
    requiresIAP,
    exemptFromCommission,
    commissionRate: exemptFromCommission ? 0 : 0.3, // 30% for digital goods
    recommendedPaymentMethod,
  };
}

