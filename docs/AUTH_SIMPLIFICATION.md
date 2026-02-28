# Auth-Middleware Vereinfachungspotenzial

**Hauptdokumentation:** [AUTHENTICATION_ARCHITECTURE.md](./AUTHENTICATION_ARCHITECTURE.md)

## Aktuelle Struktur

**WICHTIG:** Alle Authentifizierung läuft jetzt über **`auth.mojo`**. Siehe Hauptdokumentation für Details zu den drei Ebenen (User, Tenant, Platform Owner).

### Haupt-Middleware (✅ Gut)
- **`authenticate`** - Unified Auth (API Key + Clerk JWT) - Wird überall verwendet
- **`optionalAuth`** - Optional auth - Spezifischer Use Case
- **`authenticateServiceApiKey`** - Service-to-Service - Spezifischer Use Case
- **`authenticateApiKeyOrService`** - Kombiniert Service + API Key - Spezifischer Use Case
- **`authenticateTenantApiKey`** - Tenant-spezifische API Keys - Spezifischer Use Case

### Redundante Middleware (❌ Könnte entfernt werden)
- **`authenticateApiKey`** - Deprecated, ruft nur `authenticate` auf
  - Wird noch in `invoices.routes.ts` verwendet (2x)
  - Wird in `authenticateApiKeyOrService` mit dynamischem Import verwendet
- **`authenticateClerk`** - Redundant, da `authenticate` bereits Clerk unterstützt
  - Wird nirgendwo verwendet (nur exportiert)

## Vereinfachungsvorschläge

### 1. `authenticateApiKey` entfernen
- ✅ In `invoices.routes.ts` durch `authenticate` ersetzen
- ✅ In `authenticateApiKeyOrService` direkt `authenticate` verwenden (statt dynamischem Import)

### 2. `authenticateClerk` entfernen
- ✅ Wird nirgendwo verwendet
- ✅ `isClerkToken` und `verifyClerkToken` bleiben (werden von `authenticate` verwendet)

### 3. Ergebnis
- **Von 8 Auth-Middleware → 6 Auth-Middleware**
- **Klarere Struktur**: Jede Middleware hat einen spezifischen Use Case
- **Weniger Verwirrung**: Keine redundanten Optionen

## Empfehlung

Die Auth-Struktur ist bereits gut vereinfacht durch:
- ✅ Gemeinsame Helper-Funktionen (`auth-helpers.ts`)
- ✅ Unified `authenticate` Middleware
- ✅ Klare Trennung der Use Cases

**Weitere Vereinfachung möglich:**
- `authenticateApiKey` entfernen (2 Stellen anpassen)
- `authenticateClerk` entfernen (nur Export entfernen)

**NICHT vereinfachen:**
- `authenticateTenantApiKey` - Verwendet anderen Service, spezifischer Use Case
- `authenticateServiceApiKey` - Spezifischer Use Case für Service-to-Service
- `authenticateApiKeyOrService` - Spezifischer Use Case für /me/* Endpoints


