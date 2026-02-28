#!/usr/bin/env node

/**
 * Remove User Data Script
 * 
 * Entfernt alle Daten für gerrit.keferstein@mojo-institut.de aus der payments.mojo Datenbank
 * 
 * Usage:
 *   node scripts/remove-user-data.js
 *   Oder mit npm:
 *   npm run remove-user-data
 */

require('dotenv').config();
const knex = require('knex');
const path = require('path');

// Load knexfile
const knexfile = require(path.resolve(__dirname, '../knexfile.js'));
const environment = process.env.NODE_ENV || 'development';
const config = knexfile[environment];

if (!config) {
  console.error(`❌ No database configuration found for environment: ${environment}`);
  process.exit(1);
}

const db = knex(config);

const USER_EMAIL = 'gerrit.keferstein@mojo-institut.de';

async function removeUserData() {
  console.log(`\n🧹 Entferne alle Daten für: ${USER_EMAIL}\n`);

  try {
    // ========================================================================
    // 1. Finde und zeige Tenants
    // ========================================================================
    console.log('📋 Suche nach Tenants...');
    const tenants = await db('tenants')
      .where(function() {
        this.where('name', 'ILIKE', '%gerrit%')
          .orWhere('name', 'ILIKE', '%keferstein%')
          .orWhere('slug', 'ILIKE', '%gerrit%')
          .orWhere('slug', 'ILIKE', '%keferstein%');
      })
      .select('id', 'name', 'slug', 'clerk_org_id', 'status', 'created_at');

    if (tenants.length > 0) {
      console.log(`\n   Gefundene Tenants (${tenants.length}):`);
      tenants.forEach((tenant, index) => {
        console.log(`   ${index + 1}. ${tenant.name} (${tenant.slug}) - ID: ${tenant.id}`);
      });
      console.log('\n   ⚠️  Diese Tenants werden gelöscht (mit allen abhängigen Daten)!\n');
    } else {
      console.log('   ✅ Keine Tenants gefunden\n');
    }

    // ========================================================================
    // 2. Lösche Waitlist-Einträge
    // ========================================================================
    console.log('📋 Lösche Waitlist-Einträge...');
    const waitlistDeleted = await db('waitlist')
      .where('email', USER_EMAIL)
      .delete();
    
    if (waitlistDeleted > 0) {
      console.log(`   ✅ ${waitlistDeleted} Waitlist-Einträge gelöscht\n`);
    } else {
      console.log('   ✅ Keine Waitlist-Einträge gefunden\n');
    }

    // ========================================================================
    // 3. Lösche Customers
    // ========================================================================
    console.log('📋 Lösche Customers...');
    const customersDeleted = await db('customers')
      .where('email', USER_EMAIL)
      .delete();
    
    if (customersDeleted > 0) {
      console.log(`   ✅ ${customersDeleted} Customer(s) gelöscht\n`);
    } else {
      console.log('   ✅ Keine Customers gefunden\n');
    }

    // ========================================================================
    // 4. Lösche Tenants (mit allen abhängigen Daten durch CASCADE)
    // ========================================================================
    if (tenants.length > 0) {
      console.log('📋 Lösche Tenants (mit allen abhängigen Daten)...');
      
      const tenantIds = tenants.map(t => t.id);
      
      // Lösche jeden Tenant (CASCADE löscht automatisch Orders, Payments, etc.)
      for (const tenant of tenants) {
        console.log(`   🗑️  Lösche Tenant: ${tenant.name} (${tenant.id})...`);
        await db('tenants').where('id', tenant.id).delete();
        console.log(`   ✅ Tenant gelöscht: ${tenant.name}`);
      }
      
      console.log(`\n   ✅ ${tenants.length} Tenant(s) gelöscht\n`);
    }

    // ========================================================================
    // 5. Zusammenfassung
    // ========================================================================
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('✅ Cleanup abgeschlossen!');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    
    console.log('📝 Zusammenfassung:');
    console.log(`   • Waitlist-Einträge: ${waitlistDeleted}`);
    console.log(`   • Customers: ${customersDeleted}`);
    console.log(`   • Tenants: ${tenants.length}`);
    console.log('\n💡 Hinweis: Clerk-Organisationen müssen manuell im Clerk Dashboard gelöscht werden.\n');

  } catch (error) {
    console.error('\n❌ Fehler beim Entfernen der Daten:', error);
    throw error;
  } finally {
    await db.destroy();
  }
}

// Run script
removeUserData()
  .then(() => {
    console.log('✨ Fertig!\n');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Script fehlgeschlagen:', error);
    process.exit(1);
  });
