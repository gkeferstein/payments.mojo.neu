-- Migration Validation Script
-- Prüft ob die GDPR-Migrationen korrekt angewendet wurden

-- Test 1: customer_clerk_mapping Tabelle
SELECT 
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM information_schema.tables 
            WHERE table_name = 'customer_clerk_mapping'
        ) THEN '✓ customer_clerk_mapping Tabelle existiert'
        ELSE '✗ customer_clerk_mapping Tabelle fehlt'
    END AS test_result;

-- Test 2: customer_clerk_mapping Spalten
SELECT 
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'customer_clerk_mapping' 
            AND column_name = 'customer_id'
        ) AND EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'customer_clerk_mapping' 
            AND column_name = 'clerk_user_id'
        ) THEN '✓ Alle Spalten vorhanden'
        ELSE '✗ Spalten fehlen'
    END AS test_result;

-- Test 3: customer_clerk_mapping Indizes
SELECT 
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM pg_indexes 
            WHERE tablename = 'customer_clerk_mapping' 
            AND indexname = 'idx_customer_clerk_user_id'
        ) AND EXISTS (
            SELECT 1 FROM pg_indexes 
            WHERE tablename = 'customer_clerk_mapping' 
            AND indexname = 'idx_customer_clerk_customer_id'
        ) THEN '✓ Alle Indizes vorhanden'
        ELSE '✗ Indizes fehlen'
    END AS test_result;

-- Test 4: customers Anonymisierungs-Felder
SELECT 
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'customers' 
            AND column_name = 'anonymized'
        ) AND EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'customers' 
            AND column_name = 'anonymized_at'
        ) AND EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'customers' 
            AND column_name = 'anonymization_reason'
        ) AND EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'customers' 
            AND column_name = 'anonymization_request_id'
        ) THEN '✓ Alle Anonymisierungs-Felder vorhanden'
        ELSE '✗ Anonymisierungs-Felder fehlen'
    END AS test_result;

-- Test 5: customers Anonymisierungs-Indizes
SELECT 
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM pg_indexes 
            WHERE tablename = 'customers' 
            AND indexname = 'idx_customers_anonymized'
        ) AND EXISTS (
            SELECT 1 FROM pg_indexes 
            WHERE tablename = 'customers' 
            AND indexname = 'idx_customers_anonymized_at'
        ) THEN '✓ Alle Anonymisierungs-Indizes vorhanden'
        ELSE '✗ Anonymisierungs-Indizes fehlen'
    END AS test_result;

-- Test 6: Foreign Key Constraint
SELECT 
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM information_schema.table_constraints 
            WHERE table_name = 'customer_clerk_mapping' 
            AND constraint_type = 'FOREIGN KEY'
            AND constraint_name LIKE '%customer_id%'
        ) THEN '✓ Foreign Key Constraint vorhanden'
        ELSE '✗ Foreign Key Constraint fehlt'
    END AS test_result;

-- Test 7: Unique Constraint auf clerk_user_id
SELECT 
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM information_schema.table_constraints 
            WHERE table_name = 'customer_clerk_mapping' 
            AND constraint_type = 'UNIQUE'
            AND constraint_name LIKE '%clerk_user_id%'
        ) THEN '✓ Unique Constraint auf clerk_user_id vorhanden'
        ELSE '✗ Unique Constraint fehlt'
    END AS test_result;

-- Zusammenfassung
SELECT '=== Migration Validation Complete ===' AS summary;



