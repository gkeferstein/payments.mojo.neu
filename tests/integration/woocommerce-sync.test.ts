/**
 * Integration Test: WooCommerce Sync
 * Tests WooCommerce order synchronization (requires database)
 */

import { db } from '../../src/infrastructure/database';
import { woocommerceSyncService } from '../../src/domains/woocommerce/services/woocommerce-sync.service';
import { tenantChannelConfigService } from '../../src/domains/tenant/services/tenant-channel-config.service';
import { tenantService } from '../../src/domains/tenant/services';

// Integration tests require Postgres. Opt-in via env flag.
const describeIntegration =
  process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

describeIntegration('WooCommerce Sync Integration', () => {
  let testTenantId: string;

  beforeAll(async () => {
    // Create a test tenant
    const tenant = await tenantService.createTenant({
      name: 'Test Tenant for WooCommerce Sync',
      slug: 'test-woocommerce-sync',
    });
    testTenantId = tenant.id;
  });

  afterAll(async () => {
    if (!testTenantId) return;

    // Cleanup: Delete test tenant (cascade will delete channel configs and orders)
    try {
      await db('tenants').where('id', testTenantId).delete();
    } catch (error) {
      // Ignore cleanup errors
    }
  });

  describe('Sync Service', () => {
    it('should throw error if WooCommerce config not found', async () => {
      await expect(woocommerceSyncService.syncOrders(testTenantId)).rejects.toThrow(
        'WooCommerce configuration not found'
      );
    });

    it('should throw error if base_url not configured', async () => {
      await tenantChannelConfigService.upsertChannelConfig(testTenantId, 'woocommerce', {
        enabled: true,
        // base_url missing
      });

      await expect(woocommerceSyncService.syncOrders(testTenantId)).rejects.toThrow(
        'WooCommerce base_url not configured'
      );
    });

    it('should throw error if API credentials missing', async () => {
      await tenantChannelConfigService.upsertChannelConfig(testTenantId, 'woocommerce', {
        enabled: true,
        base_url: 'https://example.com',
        // API keys missing
      });

      await expect(woocommerceSyncService.syncOrders(testTenantId)).rejects.toThrow(
        'WooCommerce API credentials not configured'
      );
    });
  });
});

