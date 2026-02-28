# Clerk Custom Session Claims Setup

## KISS-Prinzip: `is_platform_admin` direkt im JWT Token

Anstatt `is_platform_admin` über mehrere API-Calls zu propagieren, wird es direkt in den Clerk JWT Token eingebettet.

## Setup im Clerk Dashboard

### 1. Öffne das Clerk Dashboard
- https://dashboard.clerk.com
- Wähle deine Anwendung (z.B. `measured-bedbug-19`)

### 2. Navigiere zu Sessions → Customize session token
- Klicke auf **"Sessions"** in der linken Sidebar
- Klicke auf **"Customize session token"** (oder "Edit")

### 3. Füge den Custom Claim hinzu

Ersetze den Session Token Content mit:

```json
{
  "is_platform_admin": "{{user.public_metadata.is_platform_admin}}"
}
```

> **WICHTIG:** Verwende `public_metadata`, nicht `private_metadata`!

### 4. Speichern
- Klicke auf **"Save"**
- Die Änderung ist sofort aktiv für alle neuen Tokens

## User als Platform Admin markieren

### Option A: Clerk Dashboard
1. Gehe zu **Users** → Wähle einen User
2. Klicke auf **"Edit metadata"**
3. Füge unter **"Public metadata"** hinzu:
```json
{
  "is_platform_admin": true
}
```

### Option B: Clerk API (Backend)
```typescript
import { clerkClient } from '@clerk/nextjs/server';

await clerkClient.users.updateUserMetadata(userId, {
  publicMetadata: {
    is_platform_admin: true,
  },
});
```

### Option C: auth.mojo Webhook (bereits implementiert)
Der `user.updated` Webhook in `auth.mojo/src/routes/webhooks.ts` synchronisiert automatisch:
- Liest `is_platform_admin` aus Clerk `publicMetadata`
- Speichert es in der auth.mojo Datenbank

## Verifizierung

### 1. Token decodieren (jwt.io)
Nach dem Login den Token in https://jwt.io einfügen. Du solltest sehen:

```json
{
  "sub": "user_xxx",
  "exp": 1234567890,
  "is_platform_admin": true,
  ...
}
```

### 2. Im Browser Console
```javascript
// Token aus Cookie holen
const token = document.cookie.split('; ').find(c => c.startsWith('auth_mojo_token='))?.split('=')[1];

// Payload decodieren
const payload = JSON.parse(atob(token.split('.')[1]));
console.log('is_platform_admin:', payload.is_platform_admin);
```

## Frontend-Nutzung

### account.mojo
```typescript
import { isPlatformAdminFromToken } from '@/lib/auth-token';

// KISS: Direkt aus Token lesen
const isAdmin = isPlatformAdminFromToken();
```

### TenantProvider
```typescript
// Primär: Token-Claim (sofort verfügbar)
// Fallback: API-Response (für Abwärtskompatibilität)
const isPlatformAdmin = isPlatformAdminFromToken() || user?.platformRole === 'platform_admin';
```

## Vorteile dieser Lösung

1. **Sofort verfügbar**: Kein API-Call nötig nach Login
2. **Robust**: Funktioniert auch wenn Backend-API langsam/offline
3. **KISS**: Eine Quelle der Wahrheit (Clerk)
4. **Sicher**: Clerk signiert den Token, kann nicht gefälscht werden

## Migration

Nachdem Clerk konfiguriert ist:
1. User ausloggen
2. Neu einloggen
3. `is_platform_admin` ist sofort im Token verfügbar

