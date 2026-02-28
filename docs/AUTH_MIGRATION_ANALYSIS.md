# Auth System Migration - Analyse

**Datum:** 2026-01-15  
**Status:** ✅ Migration abgeschlossen (2026-01-15)

## Problem

payments.mojo verwendet aktuell **auth.mojo für Token-Verifikation**, aber laut platform.mojo Rules soll:
- **Clerk direkt** für Token-Verifikation verwendet werden
- **auth.mojo** nur für Account Management und Entitlements
- **Kein MOJO Token System** mehr

## Aktueller Stand

### ❌ Falsch: Token-Verifikation via auth.mojo

**Datei:** `src/api/middleware/auth.middleware.ts`
```typescript
// Zeile 202: Verwendet auth.mojo für Token-Verifikation
const verifyResult = await authMojoClient.verifyToken(token, tenantHeader);
```

**Datei:** `src/api/middleware/unified-auth.middleware.ts`
```typescript
// Zeile 192: Verwendet auth.mojo für Token-Verifikation
const verifyResult = await authMojoClient.verifyToken(token, tenantHeader);
```

### ❌ Deprecated: MOJO Token Dokumentation

- `docs/MOJO_TOKEN.md` - sollte entfernt oder als deprecated markiert werden
- Verweise auf MOJO Token System in Code-Kommentaren

## Ziel-Zustand (gemäß platform.mojo Rules)

### ✅ Richtig: Direkte Clerk-Verifikation

```typescript
import { verifyToken } from '@clerk/backend';

// Token direkt mit Clerk verifizieren
const payload = await verifyToken(token, { secretKey: process.env.CLERK_SECRET_KEY });

// Account-Daten von auth.mojo laden
const accountResponse = await fetch(`${AUTH_API_URL}/account/${payload.sub}`, {
  headers: { 'Authorization': `Bearer ${token}` }
});

// Entitlements von auth.mojo laden
const entitlementsResponse = await fetch(`${AUTH_API_URL}/entitlements/${payload.sub}`, {
  headers: { 'Authorization': `Bearer ${token}` }
});
```

## Migration Plan

### 1. Dependencies hinzufügen

```bash
pnpm add @clerk/backend
```

### 2. Auth Middleware migrieren

**Dateien:**
- `src/api/middleware/auth.middleware.ts`
- `src/api/middleware/unified-auth.middleware.ts`

**Änderungen:**
- Ersetze `authMojoClient.verifyToken()` durch `verifyToken()` von `@clerk/backend`
- Lade Account-Daten von auth.mojo nach Token-Verifikation
- Lade Entitlements von auth.mojo nach Token-Verifikation

### 3. Auth Mojo Client anpassen

**Datei:** `src/infrastructure/auth/auth-mojo.client.ts`

**Änderungen:**
- Entferne `verifyToken()` Methode (wird nicht mehr benötigt)
- Behalte nur Account-Management Methoden:
  - `getSession()` - für Account-Daten
  - `getTenants()` - für Tenant-Liste
  - `lookupUser()` - für User-Lookup

### 4. Dokumentation aktualisieren

- Markiere `docs/MOJO_TOKEN.md` als deprecated
- Aktualisiere `docs/AUTHENTICATION_ARCHITECTURE.md` mit Clerk-Integration
- Entferne Verweise auf MOJO Token System

### 5. Tests anpassen

- Aktualisiere Auth-Middleware Tests
- Entferne MOJO Token Tests
- Füge Clerk-Verifikation Tests hinzu

## Abhängigkeiten

- `@clerk/backend` Package muss installiert werden
- `CLERK_SECRET_KEY` Environment Variable muss gesetzt sein
- `AUTH_API_URL` für Account/Entitlements API Calls

## Risiken

1. **Breaking Changes:** Bestehende Clients müssen Clerk-Tokens verwenden
2. **Token-Format:** Clerk-Tokens haben andere Claims als MOJO-Tokens
3. **Session-Gültigkeit:** Clerk-Tokens haben 7 Tage Gültigkeit (laut Rules)

## Migration Checklist

- [ ] `@clerk/backend` Package installieren
- [ ] Auth Middleware migrieren (auth.middleware.ts)
- [ ] Auth Middleware migrieren (unified-auth.middleware.ts)
- [ ] Auth Mojo Client anpassen (verifyToken entfernen)
- [ ] Account/Entitlements API Calls hinzufügen
- [ ] Tests aktualisieren
- [ ] Dokumentation aktualisieren
- [ ] Environment Variables prüfen
- [ ] Integration Tests durchführen
