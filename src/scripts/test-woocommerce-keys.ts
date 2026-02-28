/**
 * Test Script: Check WooCommerce API Keys
 * Decrypts and tests the stored API keys for a tenant
 */

import { loadEnv } from '../utils/env';

// Load environment variables (.env.local overrides .env)
loadEnv();

import { db } from '../infrastructure/database';
import { tenantChannelConfigService } from '../domains/tenant/services/tenant-channel-config.service';

const TENANT_ID = process.argv[2] || '18d6e72d-80b9-44d9-bdcf-2235a1813142';

async function testWooCommerceKeys() {
  try {
    console.log('🔍 Testing WooCommerce API Keys for tenant:', TENANT_ID);
    console.log('');

    // Get channel config
    const config = await tenantChannelConfigService.getChannelConfig(TENANT_ID, 'woocommerce');
    
    if (!config) {
      console.error('❌ No WooCommerce config found for tenant');
      process.exit(1);
    }

    console.log('📋 Configuration:');
    console.log('  Base URL:', config.base_url);
    console.log('  Enabled:', config.enabled);
    console.log('');

    // Get decrypted credentials
    const apiKey = await tenantChannelConfigService.getDecryptedConsumerKey(TENANT_ID, 'woocommerce');
    const apiSecret = await tenantChannelConfigService.getDecryptedConsumerSecret(TENANT_ID, 'woocommerce');

    if (!apiKey || !apiSecret) {
      console.error('❌ API Keys not found or could not be decrypted');
      process.exit(1);
    }

    console.log('🔑 Decrypted API Keys:');
    console.log('  Consumer Key:', apiKey.substring(0, 10) + '...' + apiKey.substring(apiKey.length - 5));
    console.log('  Consumer Secret:', apiSecret.substring(0, 10) + '...' + apiSecret.substring(apiSecret.length - 5));
    console.log('  Key Length:', apiKey.length, '(expected: ~67-72 for ck_...)');
    console.log('  Secret Length:', apiSecret.length, '(expected: ~142-152 for cs_...)');
    console.log('');

    // Validate format
    if (!apiKey.startsWith('ck_')) {
      console.warn('⚠️  Warning: Consumer Key does not start with "ck_"');
    }
    if (!apiSecret.startsWith('cs_')) {
      console.warn('⚠️  Warning: Consumer Secret does not start with "cs_"');
    }
    console.log('');

    // Test API connection
    const baseUrl = config.base_url?.replace(/\/$/, '');
    if (!baseUrl) {
      console.error('❌ No base URL configured');
      process.exit(1);
    }

    const testUrl = `${baseUrl}/wp-json/wc/v3/system_status`;
    const authHeader = 'Basic ' + Buffer.from(`${apiKey}:${apiSecret}`).toString('base64');

    console.log('🌐 Testing API Connection:');
    console.log('  URL:', testUrl);
    console.log('  Method: GET');
    console.log('');

    const response = await fetch(testUrl, {
      method: 'GET',
      headers: {
        'Authorization': authHeader,
        'Content-Type': 'application/json',
      },
    });

    console.log('📡 Response:');
    console.log('  Status:', response.status, response.statusText);
    console.log('  Headers:', JSON.stringify(Object.fromEntries(response.headers.entries()), null, 2));
    console.log('');

    if (response.ok) {
      const data = await response.json();
      console.log('✅ Connection successful!');
      console.log('  Response data:', JSON.stringify(data, null, 2).substring(0, 500));
    } else {
      const errorText = await response.text();
      console.error('❌ Connection failed!');
      console.error('  Error:', errorText);
      
      try {
        const errorJson = JSON.parse(errorText);
        console.error('  Parsed Error:', JSON.stringify(errorJson, null, 2));
      } catch {
        // Not JSON
      }
    }

    await db.destroy();
  } catch (error: any) {
    console.error('❌ Error:', error.message);
    console.error('Stack:', error.stack);
    await db.destroy();
    process.exit(1);
  }
}

testWooCommerceKeys();

