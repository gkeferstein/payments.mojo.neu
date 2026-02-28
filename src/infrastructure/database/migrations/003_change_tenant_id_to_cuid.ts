/**
 * Migration: Change tenant IDs from UUID to CUID (auth.mojo format)
 * 
 * KISS: payments.mojo verwendet jetzt direkt auth.mojo Tenant-IDs (CUIDs) statt UUIDs.
 * Dies eliminiert die Notwendigkeit für Mapping-Logik zwischen den beiden Systemen.
 * 
 * auth.mojo ist die Source of Truth für Tenants.
 */

import { Knex } from 'knex';
import { logger } from '../../logging/logger';

export async function up(knex: Knex): Promise<void> {
  // Liste aller Tabellen mit tenant_id Foreign Keys
  const tablesWithTenantId = [
    'customers',
    'products',
    'orders',
    'order_items',
    'payments',
    'invoices',
    'invoice_items',
    'ledger_entries',
    'tenant_api_keys',
    'tenant_channel_configs',
    'tax_settings',
    'datev_configs',
    'invoice_number_configs',
    'affiliate_commissions',
    'entitlements',
    'sessions',
    'audit_logs',
    'webhook_events',
    'statement_entries',
    'woocommerce_sync_logs',
  ];

  /**
   * Helper: Execute SQL with savepoint for error isolation
   */
  async function executeWithSavepoint<T>(
    savepointName: string,
    operation: () => Promise<T>
  ): Promise<T | null> {
    try {
      await knex.raw(`SAVEPOINT ${savepointName}`);
      const result = await operation();
      await knex.raw(`RELEASE SAVEPOINT ${savepointName}`);
      return result;
    } catch (error: any) {
      await knex.raw(`ROLLBACK TO SAVEPOINT ${savepointName}`).catch(() => {
        // Ignore if savepoint doesn't exist
      });
      logger.warn(`Error in savepoint ${savepointName}`, { error: error.message });
      return null;
    }
  }

  // Schritt 1: Alle Foreign Key Constraints entfernen
  for (const tableName of tablesWithTenantId) {
    await executeWithSavepoint(`drop_fk_${tableName}`, async () => {
      // Prüfe ob Tabelle existiert
      const tableExists = await knex.schema.hasTable(tableName);
      if (!tableExists) {
        logger.info(`Skipping ${tableName} - table does not exist`);
        return;
      }

      // Finde Foreign Key Constraint Name (alle FKs die auf tenants.id verweisen)
      const foreignKeys = await knex.raw(`
        SELECT tc.constraint_name
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu 
          ON tc.constraint_name = kcu.constraint_name
          AND tc.table_schema = kcu.table_schema
        JOIN information_schema.constraint_column_usage ccu 
          ON ccu.constraint_name = tc.constraint_name
          AND ccu.table_schema = tc.table_schema
        WHERE tc.table_name = $1 
          AND tc.constraint_type = 'FOREIGN KEY'
          AND ccu.table_name = 'tenants'
          AND ccu.column_name = 'id'
      `, [tableName]);

      for (const fk of foreignKeys.rows || []) {
        await knex.raw(`ALTER TABLE "${tableName}" DROP CONSTRAINT IF EXISTS "${fk.constraint_name}"`);
        logger.info(`Dropped FK constraint ${fk.constraint_name} from ${tableName}`);
      }
    });
  }

  // Schritt 2: Alle tenant_id Spalten von UUID auf VARCHAR(255) ändern
  for (const tableName of tablesWithTenantId) {
    await executeWithSavepoint(`alter_tenant_id_${tableName}`, async () => {
      const tableExists = await knex.schema.hasTable(tableName);
      if (!tableExists) {
        logger.info(`Skipping ${tableName} - table does not exist`);
        return;
      }

      // Prüfe ob Spalte existiert
      const columnExists = await knex.schema.hasColumn(tableName, 'tenant_id');
      if (!columnExists) {
        logger.info(`Skipping ${tableName} - tenant_id column does not exist`);
        return;
      }

      await knex.raw(`
        ALTER TABLE "${tableName}" 
        ALTER COLUMN tenant_id TYPE VARCHAR(255) USING tenant_id::text
      `);
      logger.info(`Changed tenant_id in ${tableName} to VARCHAR(255)`);
    });
  }

  // Schritt 3: tenants.id von UUID auf VARCHAR(255) ändern
  await executeWithSavepoint('alter_tenants_id', async () => {
    const tableExists = await knex.schema.hasTable('tenants');
    if (!tableExists) {
      throw new Error('tenants table does not exist');
    }

    // Prüfe ob Spalte bereits VARCHAR(255) ist
    const columnInfo = await knex.raw(`
      SELECT data_type, character_maximum_length
      FROM information_schema.columns
      WHERE table_name = 'tenants' AND column_name = 'id'
    `);

    const currentType = columnInfo.rows?.[0]?.data_type;
    const maxLength = columnInfo.rows?.[0]?.character_maximum_length;

    if (currentType === 'character varying' && maxLength === '255') {
      logger.info('tenants.id is already VARCHAR(255), skipping');
      return;
    }

    await knex.raw(`
      ALTER TABLE tenants 
      ALTER COLUMN id TYPE VARCHAR(255) USING id::text
    `);
    logger.info('Changed tenants.id to VARCHAR(255)');
  });

  // Schritt 4: Foreign Key Constraints wieder hinzufügen
  for (const tableName of tablesWithTenantId) {
    await executeWithSavepoint(`add_fk_${tableName}`, async () => {
      const tableExists = await knex.schema.hasTable(tableName);
      if (!tableExists) {
        logger.info(`Skipping ${tableName} - table does not exist`);
        return;
      }

      // Prüfe ob tenant_id Spalte existiert
      const columnExists = await knex.schema.hasColumn(tableName, 'tenant_id');
      if (!columnExists) {
        logger.info(`Skipping ${tableName} - tenant_id column does not exist`);
        return;
      }

      // KISS: Prüfe ob Constraint bereits existiert (tenant_id sollte immer NOT NULL sein - CUID-Standard)
      const existingFk = await knex.raw(`
        SELECT constraint_name
        FROM information_schema.table_constraints
        WHERE table_name = $1 
          AND constraint_type = 'FOREIGN KEY'
          AND constraint_name LIKE '%tenant%'
      `, [tableName]);

      if (existingFk.rows && existingFk.rows.length > 0) {
        logger.info(`FK constraint already exists for ${tableName}, skipping`);
        return;
      }

      const constraintName = `${tableName}_tenant_id_fk`;
      await knex.raw(`
        ALTER TABLE "${tableName}" 
        ADD CONSTRAINT "${constraintName}" 
        FOREIGN KEY (tenant_id) 
        REFERENCES tenants(id) 
        ON DELETE CASCADE
      `);
      logger.info(`Added FK constraint to ${tableName}`);
    });
  }
}

export async function down(knex: Knex): Promise<void> {
  // Rollback: Ändere zurück zu UUID
  // WARNUNG: Dies funktioniert nur, wenn alle tenant_ids gültige UUIDs sind!
  
  const tablesWithTenantId = [
    'customers',
    'products',
    'orders',
    'order_items',
    'payments',
    'invoices',
    'invoice_items',
    'ledger_entries',
    'tenant_api_keys',
    'tenant_channel_configs',
    'tax_settings',
    'datev_configs',
    'invoice_number_configs',
    'affiliate_commissions',
    'entitlements',
    'sessions',
    'audit_logs',
    'webhook_events',
    'statement_entries',
    'woocommerce_sync_logs',
  ];

  // Foreign Keys entfernen
  for (const tableName of tablesWithTenantId) {
    try {
      const tableExists = await knex.schema.hasTable(tableName);
      if (!tableExists) continue;

      await knex.raw(`
        ALTER TABLE ?? 
        DROP CONSTRAINT IF EXISTS ??_tenant_id_fk
      `, [tableName, tableName]);
    } catch (error: any) {
      logger.warn(`Error dropping FK from ${tableName}`, { error: error.message });
    }
  }

  // tenant_id Spalten zurück zu UUID
  for (const tableName of tablesWithTenantId) {
    try {
      const tableExists = await knex.schema.hasTable(tableName);
      if (!tableExists) continue;

      await knex.raw(`
        ALTER TABLE ?? 
        ALTER COLUMN tenant_id TYPE UUID USING tenant_id::uuid
      `, [tableName]);
    } catch (error: any) {
      logger.warn(`Error changing tenant_id in ${tableName} back to UUID`, { error: error.message });
    }
  }

  // tenants.id zurück zu UUID
  await knex.raw(`
    ALTER TABLE tenants 
    ALTER COLUMN id TYPE UUID USING id::uuid
  `);

  // Foreign Keys wieder hinzufügen
  for (const tableName of tablesWithTenantId) {
    try {
      const tableExists = await knex.schema.hasTable(tableName);
      if (!tableExists) continue;

      const columnExists = await knex.schema.hasColumn(tableName, 'tenant_id');
      if (!columnExists) continue;

      await knex.raw(`
        ALTER TABLE ?? 
        ADD CONSTRAINT ??_tenant_id_fk 
        FOREIGN KEY (tenant_id) 
        REFERENCES tenants(id) 
        ON DELETE CASCADE
      `, [tableName, tableName]);
    } catch (error: any) {
      logger.warn(`Error adding FK to ${tableName}`, { error: error.message });
    }
  }
}

