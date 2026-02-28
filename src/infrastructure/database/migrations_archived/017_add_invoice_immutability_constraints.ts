/**
 * Migration: Add immutability constraints for finalized invoices
 *
 * Prevents modification of critical fields after invoice is issued
 * Ensures data integrity for finalized invoices
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // Create function to prevent updates to finalized invoices
  await knex.raw(`
    CREATE OR REPLACE FUNCTION prevent_finalized_invoice_changes()
    RETURNS TRIGGER AS $$
    BEGIN
      -- If status is not 'draft', prevent changes to critical fields
      IF OLD.status != 'draft' AND NEW.status != 'void' THEN
        -- Prevent changes to invoice_number once set
        IF OLD.invoice_number IS NOT NULL AND OLD.invoice_number != NEW.invoice_number THEN
          RAISE EXCEPTION 'Cannot change invoice_number for finalized invoice (status: %)', OLD.status;
        END IF;
        
        -- Prevent changes to issued_at once set
        IF OLD.issued_at IS NOT NULL AND OLD.issued_at != NEW.issued_at THEN
          RAISE EXCEPTION 'Cannot change issued_at for finalized invoice (status: %)', OLD.status;
        END IF;
        
        -- Prevent changes to customer_snapshot for finalized invoices
        IF OLD.status != 'draft' AND OLD.customer_snapshot::text != NEW.customer_snapshot::text THEN
          RAISE EXCEPTION 'Cannot change customer_snapshot for finalized invoice (status: %)', OLD.status;
        END IF;
        
        -- Prevent changes to invoice_items for finalized invoices
        IF OLD.status != 'draft' AND OLD.invoice_items::text != NEW.invoice_items::text THEN
          RAISE EXCEPTION 'Cannot change invoice_items for finalized invoice (status: %)', OLD.status;
        END IF;
        
        -- Prevent changes to financial amounts for finalized invoices (except status-related updates)
        IF OLD.status != 'draft' AND (
          OLD.subtotal != NEW.subtotal OR
          OLD.tax_total != NEW.tax_total OR
          OLD.shipping_total != NEW.shipping_total OR
          OLD.discount_total != NEW.discount_total OR
          OLD.grand_total != NEW.grand_total
        ) THEN
          RAISE EXCEPTION 'Cannot change financial amounts for finalized invoice (status: %)', OLD.status;
        END IF;
      END IF;
      
      RETURN NEW;
    END;
    $$ LANGUAGE plpgsql;
  `);

  // Create trigger to enforce immutability
  await knex.raw(`
    CREATE TRIGGER prevent_finalized_invoice_changes_trigger
    BEFORE UPDATE ON invoices
    FOR EACH ROW
    EXECUTE FUNCTION prevent_finalized_invoice_changes();
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('DROP TRIGGER IF EXISTS prevent_finalized_invoice_changes_trigger ON invoices');
  await knex.raw('DROP FUNCTION IF EXISTS prevent_finalized_invoice_changes');
}
