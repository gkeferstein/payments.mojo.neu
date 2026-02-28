/**
 * Migration: Create invoice number sequence
 *
 * Creates a PostgreSQL sequence for generating invoice numbers
 * Uses year-based sequences for better organization (e.g., INV-2024-0001)
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // Create sequence for current year (2024)
  // This can be extended for future years as needed
  const currentYear = new Date().getFullYear();

  await knex.raw(`
    CREATE SEQUENCE invoice_number_sequence_${currentYear}
      START WITH 1
      INCREMENT BY 1
      NO MINVALUE
      NO MAXVALUE
      CACHE 1;
  `);

  // Create a function to get the next invoice number
  // Format: INV-{YYYY}-{SEQUENCE} (e.g., INV-2024-0001)
  await knex.raw(`
    CREATE OR REPLACE FUNCTION get_next_invoice_number()
    RETURNS TEXT AS $$
    DECLARE
      current_year INTEGER;
      sequence_name TEXT;
      next_val BIGINT;
      formatted_number TEXT;
    BEGIN
      current_year := EXTRACT(YEAR FROM CURRENT_DATE)::INTEGER;
      sequence_name := 'invoice_number_sequence_' || current_year;
      
      -- Create sequence for current year if it doesn't exist
      IF NOT EXISTS (
        SELECT 1 FROM pg_sequences WHERE sequencename = sequence_name
      ) THEN
        EXECUTE format('CREATE SEQUENCE %I START WITH 1 INCREMENT BY 1 NO MINVALUE NO MAXVALUE CACHE 1', sequence_name);
      END IF;
      
      -- Get next value from sequence
      EXECUTE format('SELECT nextval(%L)', sequence_name) INTO next_val;
      
      -- Format: INV-YYYY-XXXX (with leading zeros, 4 digits)
      formatted_number := 'INV-' || current_year || '-' || LPAD(next_val::TEXT, 4, '0');
      
      RETURN formatted_number;
    END;
    $$ LANGUAGE plpgsql;
  `);
}

export async function down(knex: Knex): Promise<void> {
  // Drop function
  await knex.raw(`DROP FUNCTION IF EXISTS get_next_invoice_number();`);

  // Drop sequences for all years (we'll need to query existing sequences)
  // For now, just drop the 2024 sequence
  const currentYear = new Date().getFullYear();

  // Try to drop sequence, ignore if it doesn't exist
  await knex.raw(`
    DO $$ 
    BEGIN
      DROP SEQUENCE IF EXISTS invoice_number_sequence_${currentYear};
    EXCEPTION 
      WHEN undefined_object THEN NULL;
    END $$;
  `);
}
