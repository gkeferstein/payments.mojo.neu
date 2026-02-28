/**
 * Global Jest Setup
 * Runs once before all tests to configure test environment
 */

import { db } from '../src/infrastructure/database';

export default async function globalSetup(): Promise<void> {
  try {
    // ✅ KRITISCH: Drop alte Trigger, falls sie existieren (von vorherigen Migrations)
    // Diese Trigger würden sonst versuchen, payment_status_history ohne ID einzufügen
    // Da PostgreSQL keine CUIDs generieren kann, müssen wir die History-Einträge
    // explizit über Repositories erstellen, die createId() verwenden können
    await db.raw('DROP TRIGGER IF EXISTS log_payment_status_change_trigger ON payments').catch(() => {
      // Ignore errors - trigger might not exist
    });
    await db.raw('DROP TRIGGER IF EXISTS log_order_status_change_trigger ON orders').catch(() => {
      // Ignore errors - trigger might not exist
    });
    await db.raw('DROP TRIGGER IF EXISTS log_invoice_status_change_trigger ON invoices').catch(() => {
      // Ignore errors - trigger might not exist
    });
    await db.raw('DROP FUNCTION IF EXISTS log_payment_status_change').catch(() => {
      // Ignore errors - function might not exist
    });
    await db.raw('DROP FUNCTION IF EXISTS log_order_status_change').catch(() => {
      // Ignore errors - function might not exist
    });
    await db.raw('DROP FUNCTION IF EXISTS log_invoice_status_change').catch(() => {
      // Ignore errors - function might not exist
    });
  } catch (error: any) {
    // Log error but don't throw - we want tests to continue even if trigger cleanup fails
    // This is especially important when tests mock the database
    console.warn('Warning: Could not drop triggers in global setup:', error.message);
  }
}
