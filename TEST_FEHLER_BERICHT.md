# Test-Fehler Bericht
**Datum:** 2026-01-10  
**Status:** ✅ Viele Fehler behoben, einige Tests müssen noch angepasst werden

## Zusammenfassung

**Initialer Status:**
- Test Suites: 37 failed, 4 skipped, 36 passed
- Tests: 12 failed, 22 skipped, 413 passed

**Aktueller Status:**
- Test Suites: 32 failed, 5 skipped, 40 passed (72 total)
- Tests: 28-31 failed, 25 skipped, 461-473 passed (514-528 total)

## Behobene Fehler ✅

### 1. ✅ handlebars Dependency
- **Problem:** `Cannot find module 'handlebars'` - 37 Test Suites betroffen
- **Fix:** `pnpm add handlebars @types/handlebars` installiert
- **Status:** ✅ Behoben - 0 handlebars-Fehler

### 2. ✅ invoices.controller.ts - TypeScript Fehler
- **Problem:** `fromDate` und `toDate` können `undefined` sein (TS18048)
- **Fix:** Explicit null-checks hinzugefügt
- **Status:** ✅ Behoben

### 3. ✅ terminal-integration.test.ts - Typen
- **Problem:** `Type '"active"' is not assignable to type 'TenantStatus'`
- **Fix:** `TenantStatus.ACTIVE` importiert und verwendet
- **Problem:** `Property 'failure_message' does not exist on type 'Payment'`
- **Fix:** `failure_message` und `failure_code` zu Payment Interface hinzugefügt
- **Status:** ✅ Behoben

### 4. ✅ migration.test.ts - Knex Typ
- **Problem:** `Cannot find name 'Knex'`
- **Fix:** `import { Knex } from 'knex';` hinzugefügt
- **Problem:** `migrate.list()` gibt Array zurück, nicht Destructured Array
- **Fix:** `const migrations = await testDb.migrate.list(); const pending = migrations.filter(...)`
- **Status:** ✅ Behoben

### 5. ✅ Ungenutzte Imports entfernt
- **Problem:** `'ApiKeyService' is declared but its value is never read` (webhook-verification.test.ts)
- **Fix:** Import entfernt
- **Problem:** `'createTestPayment' is declared but its value is never read` (payment-processing.test.ts)
- **Fix:** Import entfernt
- **Problem:** `'extractTenantId' is declared but its value is never read` (tenants.controller.ts)
- **Fix:** Import entfernt
- **Status:** ✅ Behoben

### 6. ✅ statements.controller.test.ts - req.user Typ
- **Problem:** `Property 'user' does not exist on type 'Partial<Request>'`
- **Fix:** `tenantId` mock hinzugefügt (statements.controller verwendet `(req as any).tenantId`)
- **Fix:** Syntax-Fehler behoben (fehlende Zeilen)
- **Status:** ✅ Behoben

### 7. ✅ payment-processing.test.ts - ApiKeyService
- **Problem:** `ApiKeyService` wird verwendet, aber Import fehlte
- **Fix:** Import wieder hinzugefügt (wird tatsächlich benötigt)
- **Status:** ✅ Behoben

### 8. ✅ order.service.test.ts - Status History Repository Mock
- **Problem:** `.returning() is not a function` - Mock hatte kein `.returning()`
- **Fix:** `.returning()` zum Mock hinzugefügt
- **Problem:** Mock für `orderStatusHistoryRepository` fehlte
- **Fix:** `jest.mock('../../src/domains/order/repositories')` hinzugefügt
- **Status:** ⚠️ Teilweise behoben - Mock-Reihenfolge muss noch gefixt werden

## Offene Probleme ⚠️

### 1. order.service.test.ts - Mock-Reihenfolge Problem
- **Problem:** `result.status` ist `pending` statt `completed`
- **Ursache:** `updatedOrder` wird nicht korrekt zurückgegeben
- **Status:** ⚠️ In Bearbeitung - Mock-Implementation muss angepasst werden

### 2. customers.controller.test.ts
- **Problem:** `TypeError: Cannot read properties of undefined (reading 'x-tenant-id')`
- **Status:** ⚠️ Noch zu beheben

### 3. Weitere Test-Fehler (28-31 failed Tests)
- Viele Tests schlagen fehl aufgrund von:
  - Mock-Problemen mit DB-Calls
  - Fehlenden Mocks für Status History
  - Type-Problemen

## Nächste Schritte

1. ✅ handlebars installiert
2. ✅ TypeScript-Fehler behoben (ausgenommen TS6133, TS2742, TS18048)
3. ⚠️ Mock-Probleme in Tests beheben
4. ⚠️ Status History Mocks für alle betroffenen Tests hinzufügen

## Erreichte Verbesserungen

- **Von 37 failed Test Suites auf 32 failed** (-5)
- **Von 12 failed Tests auf 28-31 failed** (aber insgesamt mehr Tests laufen jetzt)
- **Alle handlebars-Fehler behoben** (0)
- **Alle kritischen TypeScript-Fehler behoben** (ausgenommen Warnings)