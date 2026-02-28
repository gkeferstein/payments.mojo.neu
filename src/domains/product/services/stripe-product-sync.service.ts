/**
 * Stripe Product Sync Service
 *
 * Synchronizes products from payments.mojo (SSOT) to Stripe.
 * - Creates Stripe Products and Prices when products are created locally
 * - Updates Stripe when local products are modified
 * - Archives Stripe products when local products are archived
 */

import Stripe from 'stripe';
import { logger } from '../../../infrastructure/logging/logger';
import { Product, ProductType, BillingInterval } from '../models';

export interface StripeSyncResult {
  stripeProductId: string;
  stripePriceId: string;
  synced: boolean;
  error?: string;
}

export interface StripeSyncStatus {
  synced: boolean;
  lastSyncedAt: Date | null;
  error: string | null;
}

export class StripeProductSyncService {
  private stripe: Stripe | null = null;

  constructor() {
    const apiKey = process.env.STRIPE_SECRET_KEY;
    if (apiKey) {
      this.stripe = new Stripe(apiKey, {
        apiVersion: '2025-02-24.acacia',
      });
    } else {
      logger.warn('STRIPE_SECRET_KEY not set - Stripe sync will be disabled');
    }
  }

  /**
   * Check if Stripe sync is enabled
   */
  isEnabled(): boolean {
    return this.stripe !== null;
  }

  /**
   * Sync a product to Stripe
   * Creates both a Stripe Product and a Price
   */
  async syncToStripe(product: Product): Promise<StripeSyncResult> {
    if (!this.stripe) {
      logger.warn('Stripe sync disabled - skipping sync for product', { productId: product.id });
      return {
        stripeProductId: '',
        stripePriceId: '',
        synced: false,
        error: 'Stripe not configured',
      };
    }

    try {
      logger.info('Syncing product to Stripe', {
        productId: product.id,
        name: product.name,
        existingStripeProductId: product.stripe_product_id,
      });

      let stripeProduct: Stripe.Product;

      // Check if product already exists in Stripe
      if (product.stripe_product_id) {
        // Update existing product
        stripeProduct = await this.stripe.products.update(product.stripe_product_id, {
          name: product.name,
          description: product.description || undefined,
          active: product.status === 'active',
          metadata: {
            payments_product_id: product.id,
            tenant_id: product.tenant_id || 'global',
            sku: product.sku || '',
          },
        });
        logger.info('Updated existing Stripe product', { stripeProductId: stripeProduct.id });
      } else {
        // Create new product
        stripeProduct = await this.stripe.products.create({
          name: product.name,
          description: product.description || undefined,
          active: product.status === 'active',
          metadata: {
            payments_product_id: product.id,
            tenant_id: product.tenant_id || 'global',
            sku: product.sku || '',
          },
        });
        logger.info('Created new Stripe product', { stripeProductId: stripeProduct.id });
      }

      // Create or update price
      let stripePrice: Stripe.Price;

      if (product.stripe_price_id) {
        // Stripe doesn't allow updating prices, so we need to create a new one
        // and archive the old one if price changed
        const existingPrice = await this.stripe.prices.retrieve(product.stripe_price_id);
        const existingAmount = existingPrice.unit_amount || 0;
        const newAmount = Math.round(product.price * 100);

        if (
          existingAmount !== newAmount ||
          existingPrice.currency !== product.currency.toLowerCase()
        ) {
          // Archive old price and create new one
          await this.stripe.prices.update(product.stripe_price_id, { active: false });
          stripePrice = await this.createStripePrice(stripeProduct.id, product);
          logger.info('Created new Stripe price (price changed)', {
            oldPriceId: product.stripe_price_id,
            newPriceId: stripePrice.id,
          });
        } else {
          stripePrice = existingPrice;
        }
      } else {
        // Create new price
        stripePrice = await this.createStripePrice(stripeProduct.id, product);
        logger.info('Created new Stripe price', { stripePriceId: stripePrice.id });
      }

      return {
        stripeProductId: stripeProduct.id,
        stripePriceId: stripePrice.id,
        synced: true,
      };
    } catch (error: any) {
      logger.error('Failed to sync product to Stripe', {
        productId: product.id,
        error: error.message,
        stack: error.stack,
      });
      return {
        stripeProductId: product.stripe_product_id || '',
        stripePriceId: product.stripe_price_id || '',
        synced: false,
        error: error.message,
      };
    }
  }

  /**
   * Create a Stripe Price for a product
   */
  private async createStripePrice(
    stripeProductId: string,
    product: Product
  ): Promise<Stripe.Price> {
    if (!this.stripe) {
      throw new Error('Stripe not configured');
    }

    const priceData: Stripe.PriceCreateParams = {
      product: stripeProductId,
      currency: product.currency.toLowerCase(),
      unit_amount: Math.round(product.price * 100), // Convert to cents
      metadata: {
        payments_product_id: product.id,
      },
    };

    // Add recurring config for subscriptions
    if (product.product_type === ProductType.SUBSCRIPTION && product.billing_interval) {
      priceData.recurring = {
        interval: product.billing_interval === BillingInterval.YEAR ? 'year' : 'month',
      };
    }

    return this.stripe.prices.create(priceData);
  }

  /**
   * Archive a product in Stripe
   */
  async archiveInStripe(stripeProductId: string): Promise<boolean> {
    if (!this.stripe) {
      logger.warn('Stripe sync disabled - skipping archive');
      return false;
    }

    try {
      await this.stripe.products.update(stripeProductId, {
        active: false,
      });
      logger.info('Archived Stripe product', { stripeProductId });
      return true;
    } catch (error: any) {
      logger.error('Failed to archive Stripe product', {
        stripeProductId,
        error: error.message,
      });
      return false;
    }
  }

  /**
   * Activate a product in Stripe
   */
  async activateInStripe(stripeProductId: string): Promise<boolean> {
    if (!this.stripe) {
      logger.warn('Stripe sync disabled - skipping activate');
      return false;
    }

    try {
      await this.stripe.products.update(stripeProductId, {
        active: true,
      });
      logger.info('Activated Stripe product', { stripeProductId });
      return true;
    } catch (error: any) {
      logger.error('Failed to activate Stripe product', {
        stripeProductId,
        error: error.message,
      });
      return false;
    }
  }

  /**
   * Get sync status for a product
   */
  async getSyncStatus(product: Product): Promise<StripeSyncStatus> {
    if (!this.stripe) {
      return {
        synced: false,
        lastSyncedAt: null,
        error: 'Stripe not configured',
      };
    }

    if (!product.stripe_product_id) {
      return {
        synced: false,
        lastSyncedAt: null,
        error: 'Product not synced to Stripe',
      };
    }

    try {
      const stripeProduct = await this.stripe.products.retrieve(product.stripe_product_id);
      return {
        synced: true,
        lastSyncedAt: new Date(stripeProduct.updated * 1000),
        error: null,
      };
    } catch (error: any) {
      return {
        synced: false,
        lastSyncedAt: null,
        error: error.message,
      };
    }
  }

  /**
   * Verify sync between local product and Stripe
   */
  async verifySyncIntegrity(product: Product): Promise<{
    inSync: boolean;
    differences: string[];
  }> {
    if (!this.stripe || !product.stripe_product_id) {
      return { inSync: false, differences: ['Product not synced to Stripe'] };
    }

    try {
      const stripeProduct = await this.stripe.products.retrieve(product.stripe_product_id);
      const differences: string[] = [];

      if (stripeProduct.name !== product.name) {
        differences.push(
          `Name mismatch: Stripe="${stripeProduct.name}" vs Local="${product.name}"`
        );
      }

      if (stripeProduct.description !== (product.description || null)) {
        differences.push(`Description mismatch`);
      }

      const expectedActive = product.status === 'active';
      if (stripeProduct.active !== expectedActive) {
        differences.push(
          `Active status mismatch: Stripe=${stripeProduct.active} vs Local=${expectedActive}`
        );
      }

      // Check price if exists
      if (product.stripe_price_id) {
        const stripePrice = await this.stripe.prices.retrieve(product.stripe_price_id);
        const expectedAmount = Math.round(product.price * 100);
        if (stripePrice.unit_amount !== expectedAmount) {
          differences.push(
            `Price mismatch: Stripe=${stripePrice.unit_amount} vs Local=${expectedAmount}`
          );
        }
      }

      return {
        inSync: differences.length === 0,
        differences,
      };
    } catch (error: any) {
      return {
        inSync: false,
        differences: [`Error checking sync: ${error.message}`],
      };
    }
  }
}

// Singleton instance
let _stripeProductSyncServiceInstance: StripeProductSyncService | null = null;

export function getStripeProductSyncService(): StripeProductSyncService {
  if (!_stripeProductSyncServiceInstance) {
    _stripeProductSyncServiceInstance = new StripeProductSyncService();
  }
  return _stripeProductSyncServiceInstance;
}

export const stripeProductSyncService = getStripeProductSyncService();
