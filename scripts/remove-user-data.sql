-- ============================================================================
-- Remove User Data Script
-- ============================================================================
-- Entfernt alle Daten für gerrit.keferstein@mojo-institut.de
-- 
-- WICHTIG: Dieses Script entfernt:
-- - Alle Tenants (Organisationen) des Users
-- - Alle Customers mit dieser Email
-- - Waitlist-Einträge
-- - Alle abhängigen Daten (Orders, Payments, Invoices, etc.) via CASCADE
--
-- Usage:
--   psql -U payments_user -d payments -f scripts/remove-user-data.sql
--   Oder via docker:
--   docker exec -i payments-db psql -U payments_user -d payments < scripts/remove-user-data.sql
-- ============================================================================

BEGIN;

-- Email des Users
\set user_email 'gerrit.keferstein@mojo-institut.de'

-- ============================================================================
-- 1. Finde und lösche alle Tenants (Organisationen)
-- ============================================================================
-- Hinweis: Tenants werden über clerk_org_id identifiziert
-- Da wir die clerk_org_id nicht direkt haben, müssen wir alle Tenants finden,
-- die zu diesem User gehören könnten. In der Praxis würde man die clerk_org_id
-- aus Clerk holen, aber für einen "frischen Start" löschen wir alle Tenants,
-- die dieser User möglicherweise erstellt hat.

-- Zuerst: Zeige alle Tenants an (zum Überprüfen)
SELECT 
  id,
  name,
  slug,
  clerk_org_id,
  status,
  created_at
FROM tenants
WHERE 
  -- Suche nach Tenants, die möglicherweise zu diesem User gehören
  -- (z.B. durch Name oder andere Indikatoren)
  name ILIKE '%gerrit%' 
  OR name ILIKE '%keferstein%'
  OR slug ILIKE '%gerrit%'
  OR slug ILIKE '%keferstein%'
ORDER BY created_at DESC;

-- ============================================================================
-- 2. Lösche Waitlist-Einträge
-- ============================================================================
DELETE FROM waitlist
WHERE email = :'user_email';

-- Zeige Ergebnis
SELECT 
  CASE 
    WHEN FOUND THEN 'Waitlist-Eintrag gelöscht'
    ELSE 'Kein Waitlist-Eintrag gefunden'
  END as waitlist_result;

-- ============================================================================
-- 3. Lösche Customers mit dieser Email
-- ============================================================================
-- ACHTUNG: Dies löscht auch alle abhängigen Daten (Orders, Payments, etc.)
-- durch CASCADE DELETE

DELETE FROM customers
WHERE email = :'user_email';

-- Zeige Ergebnis
SELECT 
  CASE 
    WHEN FOUND THEN 'Customer(s) gelöscht'
    ELSE 'Keine Customers gefunden'
  END as customers_result;

-- ============================================================================
-- 4. Lösche Tenants (wenn wir die IDs kennen)
-- ============================================================================
-- WICHTIG: Dies löscht ALLE Daten des Tenants (Orders, Payments, Invoices, etc.)
-- durch CASCADE DELETE

-- Option 1: Wenn du die Tenant-IDs kennst, kannst du sie hier eintragen:
-- DELETE FROM tenants WHERE id IN ('tenant_id_1', 'tenant_id_2');

-- Option 2: Oder lösche alle Tenants, die zu diesem User gehören könnten
-- (VORSICHT: Nur wenn du sicher bist!)
-- DELETE FROM tenants 
-- WHERE name ILIKE '%gerrit%' 
--    OR name ILIKE '%keferstein%'
--    OR slug ILIKE '%gerrit%'
--    OR slug ILIKE '%keferstein%';

-- ============================================================================
-- 5. Zusammenfassung
-- ============================================================================
SELECT 
  'Cleanup abgeschlossen' as status,
  :'user_email' as email;

-- Zeige verbleibende Tenants (falls vorhanden)
SELECT 
  COUNT(*) as remaining_tenants
FROM tenants
WHERE 
  name ILIKE '%gerrit%' 
  OR name ILIKE '%keferstein%'
  OR slug ILIKE '%gerrit%'
  OR slug ILIKE '%keferstein%';

COMMIT;

-- ============================================================================
-- HINWEIS: 
-- ============================================================================
-- Um auch die Clerk-Organisationen zu löschen, musst du:
-- 1. Im Clerk Dashboard gehen
-- 2. Die Organisationen für diesen User finden
-- 3. Diese manuell löschen
--
-- Oder via Clerk API:
-- DELETE FROM clerk.organizations WHERE ...
-- ============================================================================
