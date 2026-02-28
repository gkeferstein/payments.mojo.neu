# Authentication Architecture - Drei Ebenen System

**Version:** 2.0.0  
**Letzte Aktualisierung:** 2026-01-15  
**Status:** Production-Ready

---

## Übersicht

Das MOJO Ökosystem verwendet ein **drei-Ebenen Authentifizierungssystem** mit expliziter Unterscheidung zwischen:

1. **User** (Einzelperson)
2. **Tenant** (Organisation mit Clerk Org)
3. **Platform Owner** (System-Administrator)

**Authentifizierung (AuthN)** läuft direkt über **Clerk**.  
**Account Management** und **Entitlements** laufen über **auth.mojo**.

---

## Die Drei Ebenen

### 1. User (Einzelperson)

**Beschreibung:** Ein einzelner Benutzer im System.

**Eigenschaften:**
- `clerkUserId`: Clerk User ID (Primary Key)
- `email`: E-Mail-Adresse (in Clerk verwaltet)
- `firstName`, `lastName`: Name (in auth.mojo verwaltet)
- `avatarUrl`: Profilbild (in auth.mojo verwaltet)
- `phone`: Telefonnummer (in auth.mojo verwaltet)

**Organization-Kontext:**
- Kann Mitglied in mehreren **Clerk Organizations** sein
- Kein expliziter Organization-Kontext = kein Tenant-Filter (nur Account-Daten)

**API-Header:**
```http
Authorization: Bearer <clerk_session_token>
X-Tenant-Id: <tenant_id>  # Optional: Spezifischer Tenant
```

---

### 2. Tenant (Organisation)

**Beschreibung:** Eine Organisation oder ein Team, zu dem ein User gehört.

**Eigenschaften:**
- `tenant_id`: Interne Tenant-ID (CUID)
- `clerkOrgId`: Clerk Organization ID (`org_...`)
- `slug`: URL-freundlicher Identifier
- `name`: Anzeigename
- `isPersonal`: `false` für Organisationen
- `role`: `owner` | `admin` | `member` (Rolle des Users im Tenant)

**Organization-Typen:**

#### Clerk Organization
- `clerkOrgId: 'org_...'` (Clerk Organization ID)
- Wird direkt von Clerk verwaltet
- Mehrere User können Mitglied sein
- Frontend verwendet `useOrganizationList()` und `useOrganization()` direkt von Clerk

**API-Header:**
```http
Authorization: Bearer <clerk_session_token>
X-Tenant-Id: <tenant_id>  # Erforderlich für Tenant-spezifische Daten
```

**Daten-Isolation:**
- Alle Daten sind mit `tenant_id` verknüpft
- Tenant kann nur eigene Daten sehen
- Platform Owner kann alle Tenants sehen (siehe unten)

---

### 3. Platform Owner (System-Administrator)

**Beschreibung:** Ein User mit System-weiten Administratorrechten.

**Eigenschaften:**
- `isPlatformAdmin: true` (explizite Flag)
- Kann **alle Tenants** sehen
- Kann **Platform View** aktivieren (kein Tenant-Filter)
- Zugriff auf System-Einstellungen

**Erkennung:**
- Wird in `auth.mojo` aus Clerk Metadata erkannt:
  - `publicMetadata.is_platform_admin === true`
  - ODER `publicMetadata.role === 'platform_admin'`
- Wird in Datenbank gespeichert (`users.is_platform_admin`)
- Wird bei Account-API-Aufruf synchronisiert

**Platform View:**
- `X-Tenant-Id` Header wird **nicht** gesendet (`null`)
- Backend filtert **nicht** nach Tenant
- Zeigt alle Daten system-weit

**API-Header:**
```http
Authorization: Bearer <clerk_session_token>
# Kein X-Tenant-Id Header = Platform View
```

---

## Datenfluss: Authentifizierung

### 1. Frontend → Backend

```typescript
// Frontend sendet Clerk Session Token
Authorization: Bearer <clerk_session_token>
X-Tenant-Id: <tenant_id>  // Optional: Für Tenant-Kontext
```

### 2. Backend → Clerk SDK

```typescript
// Service verifiziert Token direkt via Clerk SDK
import { auth } from '@clerk/nextjs/server';

const { userId, sessionId } = await auth();

if (!userId) {
  return new Response('Unauthorized', { status: 401 });
}
```

### 3. Backend → auth.mojo (Account + Entitlements)

```typescript
// Account-Daten von auth.mojo laden
const accountResponse = await fetch(`https://auth.mojo/api/v1/account/${userId}`, {
  headers: {
    'Authorization': `Bearer ${await getToken()}`
  }
});
const account = await accountResponse.json();

// Entitlements von auth.mojo laden
const entitlementsResponse = await fetch(`https://auth.mojo/api/v1/entitlements/${userId}`, {
  headers: {
    'Authorization': `Bearer ${await getToken()}`
  }
});
const { entitlements } = await entitlementsResponse.json();
```

### 4. Backend → Request Context

```typescript
// Service setzt Request-Kontext
req.user = {
  clerkUserId: userId,
  email: account.data.email,
  firstName: account.data.firstName,
  lastName: account.data.lastName,
  isPlatformAdmin: account.data.isPlatformAdmin,
};

req.tenants = account.data.tenants;
req.activeTenant = account.data.activeTenant;
req.entitlements = entitlements;
req.tenant = resolveTenant(req);  // Aus X-Tenant-Id oder activeTenant
```

---

## Login Flow

1. User klickt "Login" in beliebiger App
2. Redirect zu Clerk Sign-In (oder Clerk Component)
3. User loggt sich ein (Passwort wird in Clerk gespeichert)
4. Clerk erstellt Session (7 Tage gültig, konfigurierbar)
5. Clerk SDK setzt Session Cookie automatisch
6. App erhält User-Info via Clerk SDK (`userId`, `sessionId`)
7. App lädt Account-Daten von auth.mojo (`GET /api/v1/account/:userId`)
8. App lädt Entitlements von auth.mojo (`GET /api/v1/entitlements/:userId`)

**Alle Apps verwenden dasselbe Clerk-Instance → gleiches Passwort!**

---

## Logout Flow

1. User klickt "Logout" in beliebiger App
2. App ruft `clerk.signOut()` auf
3. Clerk invalidiert Session
4. Clerk SDK löscht Session Cookie automatisch
5. Redirect zu Landing Page

**Logout in einer App = Logout in allen Apps (nahtlose UX)**

---

## Tenant Switcher

Der Organization Switcher im Frontend ermöglicht Wechsel zwischen:

1. **Organisation** (Clerk Organization)
2. **MOJO Platform** (Platform View, nur für Platform Admins)

### Frontend Implementation

```typescript
// Organization Switcher zeigt:
import { useOrganizationList } from '@clerk/nextjs';

const { organizationList } = useOrganizationList();
const organizations = organizationList?.map(org => ({
  id: org.id,
  name: org.name,
  slug: org.slug,
  clerkOrgId: org.id
})) || [];

// Platform View (nur wenn isPlatformAdmin === true)
// isPlatformAdmin wird aus JWT Token gelesen (Clerk Custom Claim)
if (isPlatformAdmin) {
  organizations.push({
    id: 'platform-admin',
    name: '🛡️ Platform Admin',
    slug: 'platform',
    clerkOrgId: null
  });
}
```

### API-Header bei Organization-Wechsel

```typescript
// Organization
X-Tenant-Id: org_123  // Clerk Organization ID

// Platform View (kein Header)
// X-Tenant-Id wird nicht gesendet
```

---

## Integration in Services

### payments.mojo

**Middleware:** `src/api/middleware/auth.middleware.ts`

```typescript
// Clerk Session-Verifikation
import { auth } from '@clerk/nextjs/server';

const { userId, sessionId } = await auth();

if (!userId) {
  return new Response('Unauthorized', { status: 401 });
}

// Account-Daten von auth.mojo laden
const account = await fetch(`https://auth.mojo/api/v1/account/${userId}`, {
  headers: { 'Authorization': `Bearer ${await getToken()}` }
});

// Entitlements von auth.mojo laden
const entitlements = await fetch(`https://auth.mojo/api/v1/entitlements/${userId}`, {
  headers: { 'Authorization': `Bearer ${await getToken()}` }
});

// Request-Kontext setzen
req.user = account.data;
req.entitlements = entitlements.data.entitlements;
req.tenant = resolveTenant(req);
```

### campus.mojo, payments.mojo, etc.

**Frontend:** Alle verwenden **direkt** Clerk SDK:
- `@clerk/nextjs` für Next.js Apps
- `@clerk/clerk-react` für React Apps
- Clerk Components für Sign-In/Sign-Up

**Middleware:** Prüft Clerk Session via SDK und lädt Account/Entitlements von auth.mojo.

---

## Best Practices

### 1. Immer explizite Flags verwenden

```typescript
// ❌ FALSCH: Heuristik
const isPlatformAdmin = tenants.length > 1 || tenants.some(t => t.role === 'owner');

// ✅ RICHTIG: Explizite Flag
const isPlatformAdmin = account.data.isPlatformAdmin;
```

### 2. Tenant-Kontext immer prüfen

```typescript
// ❌ FALSCH: Keine Tenant-Prüfung
const payments = await paymentService.getPayments();

// ✅ RICHTIG: Tenant-Kontext prüfen
const tenantId = req.tenant?.id;
if (tenantId) {
  const payments = await paymentService.getPaymentsByTenantId(tenantId);
} else if (req.isPlatformAdmin) {
  // Platform View: Alle Daten
  const payments = await paymentService.getAllPayments();
} else {
  throw new UnauthorizedError('Tenant context required');
}
```

### 3. Platform View explizit behandeln

```typescript
// Platform View = kein X-Tenant-Id Header
if (isPlatformView) {
  // Zeige alle Tenants und deren Daten
  return null;  // Kein Tenant-Filter
}

// Tenant View = X-Tenant-Id Header vorhanden
return activeTenant.id;  // Tenant-Filter anwenden
```

---

## Sicherheit

### 1. Session-Verifikation

- Alle Sessions werden direkt via Clerk SDK verifiziert
- Clerk übernimmt automatisches Token-Refresh
- Session-Gültigkeit: 7 Tage (konfigurierbar in Clerk Dashboard)

### 2. Tenant-Isolation

- Tenant kann nur eigene Daten sehen
- `X-Tenant-Id` Header wird validiert
- Platform Owner kann alle Daten sehen (explizit)

### 3. Platform Admin

- Wird explizit aus Clerk Metadata erkannt
- Wird in Datenbank gespeichert (`isPlatformAdmin`)
- Wird bei Account-API-Aufruf synchronisiert

---

## Migration von MOJO-Token zu Clerk direkt

### Vorher (auth.mojo Token-Verifikation)

```typescript
// ❌ Alte Implementierung
import { authMojoClient } from './auth-mojo.client';
const result = await authMojoClient.verifyToken(token);
const user = result.user;
```

### Nachher (Clerk direkt + auth.mojo REST API)

```typescript
// ✅ Neue Implementierung (gemäß platform.mojo Rules)
import { verifyToken } from '@clerk/backend';
import { getAccount, getEntitlements } from './auth-api.client';

// Token direkt mit Clerk verifizieren
const clerkPayload = await verifyToken(token, {
  secretKey: process.env.CLERK_SECRET_KEY,
});
const clerkUserId = clerkPayload.sub;

// Account-Daten von auth.mojo REST API laden
const accountResponse = await getAccount(clerkUserId, token);
const account = accountResponse.data;

// Entitlements von auth.mojo REST API laden
const entitlements = await getEntitlements(clerkUserId, token);
```

---

## Troubleshooting

### Problem: Session wird nicht erkannt

**Lösung:**
1. Prüfe Clerk SDK Konfiguration: `CLERK_SECRET_KEY` gesetzt?
2. Prüfe Session Cookie: Wird von Clerk SDK gesetzt?
3. Prüfe Clerk Dashboard: Session aktiv?

### Problem: Platform Admin wird nicht erkannt

**Lösung:**
1. Prüfe Clerk Metadata: `publicMetadata.is_platform_admin === true`
2. Prüfe auth.mojo Account-API: `isPlatformAdmin` Flag vorhanden?
3. Prüfe Datenbank: `users.is_platform_admin` gesetzt?

### Problem: Tenant Switcher zeigt keine Tenants

**Lösung:**
1. Prüfe auth.mojo Account-API: `tenants` Array vorhanden?
2. Prüfe Frontend: `account.tenants` wird korrekt gesetzt?
3. Prüfe Clerk Organizations: Werden synchronisiert?

---

## Referenzen

- **Rules:** [platform.mojo/.cursor/rules/auth/](../../platform.mojo/.cursor/rules/auth/)
- **Account Management:** [auth.mojo/docs/ACCOUNT_MANAGEMENT.md](../../auth.mojo/docs/ACCOUNT_MANAGEMENT.md)
- **Entitlements:** [auth.mojo/docs/ENTITLEMENTS.md](../../auth.mojo/docs/ENTITLEMENTS.md)
- **Multi-Tenancy Isolation:** `docs/MULTITENANCY_ISOLATION.md`

---

**Letzte Aktualisierung:** 2026-01-15  
**Autor:** MOJO Development Team
