# Clerk-Authentifizierung Audit

**Datum:** 2024-12-19  
**Status:** ✅ Abgeschlossen

## Zusammenfassung

Diese Prüfung analysiert alle API-Routen auf korrekte Clerk-Integration. Frontend-Endpunkte müssen Clerk JWT Tokens akzeptieren, während Backend-Integration-Endpunkte weiterhin API Keys verwenden können.

## Gefundene Probleme und Korrekturen

### ✅ Behoben

1. **`/api/v1/me/app-entitlements`**
   - **Problem:** Verwendete `authenticateApiKeyOrService`, lehnte Clerk JWT ab
   - **Lösung:** Verwendet jetzt `authenticateClerk` spezifisch für diese Route
   - **Datei:** `src/api/v1/me/me.routes.ts`

2. **`/api/v1/orders`**
   - **Problem:** Verwendete `authenticateApiKey`, Frontend ruft `api.get('orders')` auf
   - **Lösung:** Geändert zu `authenticate` (unified), unterstützt jetzt beide Auth-Methoden
   - **Datei:** `src/api/v1/orders/orders.routes.ts`

3. **`/api/v1/api-keys`**
   - **Problem:** Verwendete `authenticateApiKey`, Frontend ruft `api.post('api-keys')` und `api.delete('api-keys/${id}')` auf
   - **Lösung:** Geändert zu `authenticate` (unified), unterstützt jetzt beide Auth-Methoden
   - **Datei:** `src/api/v1/api-keys/api-keys.routes.ts`

## Korrekt konfigurierte Routen

Die folgenden Routen verwenden bereits die korrekte Authentifizierung:

### Frontend-Endpunkte (verwenden `authenticate` - unified)
- ✅ `/api/v1/auth/me` - Clerk JWT + API Keys
- ✅ `/api/v1/tenants` - Clerk JWT + API Keys
- ✅ `/api/v1/customers` - Clerk JWT + API Keys
- ✅ `/api/v1/settings` - Clerk JWT + API Keys
- ✅ `/api/v1/payments` - Clerk JWT + API Keys
- ✅ `/api/v1/invoices` - Clerk JWT + API Keys (außer `/export` Endpunkte)
- ✅ `/api/v1/stats` - Clerk JWT + API Keys
- ✅ `/api/v1/statements` - Clerk JWT + API Keys

### Backend-Integration-Endpunkte (verwenden `authenticateApiKey`)
- ✅ `/api/v1/products` - Nur API Keys (Backend-only)
- ✅ `/api/v1/providers` - Nur API Keys (Backend-only)
- ✅ `/api/v1/terminal` - Nur API Keys (Backend-only)
- ✅ `/api/v1/webhooks` - Nur API Keys (Backend-only)
- ✅ `/api/v1/users` - Nur API Keys (Backend-only)

### Service-to-Service Endpunkte
- ✅ `/api/v1/me/*` (außer `/app-entitlements`) - SERVICE_API_KEY oder API Keys
- ✅ `/api/internal/gdpr/*` - SERVICE_API_KEY

## Authentifizierungs-Middleware Übersicht

### `authenticate` (unified)
- **Verwendung:** Frontend-Endpunkte, die beide Auth-Methoden unterstützen sollen
- **Unterstützt:** Clerk JWT Tokens + API Keys
- **Datei:** `src/api/middleware/auth.middleware.ts`

### `authenticateClerk`
- **Verwendung:** Frontend-Endpunkte, die nur Clerk JWT akzeptieren sollen
- **Unterstützt:** Nur Clerk JWT Tokens
- **Datei:** `src/api/middleware/clerk-auth.middleware.ts`

### `authenticateApiKey`
- **Verwendung:** Backend-Integration-Endpunkte (WooCommerce, POS, etc.)
- **Unterstützt:** Nur API Keys (lehnt Clerk JWT ab)
- **Datei:** `src/api/middleware/auth.middleware.ts`

### `authenticateApiKeyOrService`
- **Verwendung:** Service-to-Service Kommunikation
- **Unterstützt:** SERVICE_API_KEY oder API Keys
- **Datei:** `src/api/middleware/service-auth.middleware.ts`

## Frontend-Integration

Das Frontend (`order-hub-admin`) verwendet:
- **Clerk JWT Tokens** für alle API-Aufrufe
- **Token-Getter** aus `AuthProvider` via `globalTokenGetter`
- **Tenant-ID Header** (`X-Tenant-Id`) für Multi-Tenancy

**Wichtige Dateien:**
- `order-hub-admin/src/lib/api.ts` - API Client mit Clerk Token-Integration
- `order-hub-admin/src/hooks/useApi.ts` - React Hook für API-Aufrufe
- `order-hub-admin/src/contexts/AuthProvider.tsx` - Clerk Auth Context

## Best Practices

1. **Frontend-Endpunkte:** Verwende `authenticate` (unified) für maximale Flexibilität
2. **Backend-Integration-Endpunkte:** Verwende `authenticateApiKey` für Sicherheit
3. **Service-to-Service:** Verwende `authenticateApiKeyOrService` für externe Services
4. **Spezielle Fälle:** Verwende `authenticateClerk` wenn nur Frontend-Zugriff gewünscht

## Nächste Schritte

- ✅ Alle Frontend-Endpunkte unterstützen jetzt Clerk JWT
- ✅ Backend-Integration-Endpunkte bleiben bei API Keys
- ✅ Dokumentation aktualisiert

## Testing

Nach diesen Änderungen sollten alle Frontend-API-Aufrufe erfolgreich sein:
- ✅ `/api/v1/me/app-entitlements` - App-Entitlements abrufen
- ✅ `/api/v1/orders` - Bestellungen auflisten
- ✅ `/api/v1/api-keys` - API-Schlüssel verwalten
- ✅ Alle anderen Frontend-Endpunkte




