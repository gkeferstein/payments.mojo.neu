/**
 * Script to check demo data for a tenant
 * Usage: node scripts/check-demo-data.js <tenantId>
 */

const db = require('../src/infrastructure/database/db').default;

async function checkDemoData(tenantId) {
  console.log(`\n=== Checking Demo Data for Tenant: ${tenantId} ===\n`);

  try {
    // Check tenant
    const tenant = await db('tenants').where({ id: tenantId }).first();
    if (!tenant) {
      console.log('❌ Tenant not found!');
      return;
    }
    console.log('✅ Tenant found:', {
      id: tenant.id,
      name: tenant.name,
      demo_data_created: tenant.demo_data_created,
      demo_data_created_at: tenant.demo_data_created_at,
      demo_data_cleared_at: tenant.demo_data_cleared_at,
      is_personal: tenant.is_personal,
      stripe_connected_account_id: tenant.stripe_connected_account_id,
    });

    // Check customers
    const allCustomers = await db('customers')
      .where({ tenant_id: tenantId })
      .select('id', 'email', 'name', 'is_demo', 'created_at');
    
    const demoCustomers = allCustomers.filter(c => c.is_demo === true);
    const nonDemoCustomers = allCustomers.filter(c => c.is_demo !== true);

    console.log(`\n📊 Customers:`);
    console.log(`   Total: ${allCustomers.length}`);
    console.log(`   Demo: ${demoCustomers.length}`);
    console.log(`   Non-Demo: ${nonDemoCustomers.length}`);

    if (allCustomers.length > 0) {
      console.log(`\n   Customer Details:`);
      allCustomers.slice(0, 10).forEach(c => {
        console.log(`   - ${c.email} (${c.name}) - is_demo: ${c.is_demo}`);
      });
    }

    // Check orders
    const allOrders = await db('orders')
      .where({ tenant_id: tenantId })
      .select('id', 'order_number', 'grand_total', 'is_demo', 'created_at', 'status');
    
    const demoOrders = allOrders.filter(o => o.is_demo === true);
    const nonDemoOrders = allOrders.filter(o => o.is_demo !== true);

    console.log(`\n📦 Orders:`);
    console.log(`   Total: ${allOrders.length}`);
    console.log(`   Demo: ${demoOrders.length}`);
    console.log(`   Non-Demo: ${nonDemoOrders.length}`);

    if (allOrders.length > 0) {
      console.log(`\n   Order Details (first 10):`);
      allOrders.slice(0, 10).forEach(o => {
        console.log(`   - ${o.order_number} (${o.grand_total}€) - is_demo: ${o.is_demo} - status: ${o.status}`);
      });
    }

    // Summary
    console.log(`\n📋 Summary:`);
    console.log(`   Has Demo Data (by flag): ${tenant.demo_data_created && !tenant.demo_data_cleared_at}`);
    console.log(`   Has Demo Customers: ${demoCustomers.length > 0}`);
    console.log(`   Has Demo Orders: ${demoOrders.length > 0}`);
    console.log(`   Has Actual Demo Data: ${demoCustomers.length > 0 || demoOrders.length > 0}`);
    console.log(`   Has Stripe Account: ${!!tenant.stripe_connected_account_id}`);

    console.log(`\n=== Done ===\n`);

    // Close connection
    await db.destroy();
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

const tenantId = process.argv[2];
if (!tenantId) {
  console.error('Usage: node scripts/check-demo-data.js <tenantId>');
  console.error('Example: node scripts/check-demo-data.js c161df04-dd25-4a78-b04e-9585d8106168');
  process.exit(1);
}

checkDemoData(tenantId);
