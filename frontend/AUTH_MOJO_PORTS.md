# auth.mojo Port-Konfiguration - KISS Option 2 (Konsolidiert)

## 📋 Übersicht: auth.mojo hat ZWEI Komponenten

auth.mojo besteht aus **ZWEI** separaten Services (nach KISS Option 2 Konsolidierung):

### 1. Backend API (`apps/api`)
- **Port:** `3010`
- **URL (Development):** `http://localhost:3010`
- **URL (Production):** `https://auth.mojo-institut.de/api/v1` (oder subdomain)

**Zweck:**
- REST API für Service-to-Service Kommunikation
- Token-Validierung (`/api/v1/auth/validate`)
- Token Exchange (`/api/v1/auth/exchange`)
- User-Management, Tenants, Entitlements, etc.

### 2. Frontend Web (`apps/web`) - KISS Option 2: Alles konsolidiert!
- **Port:** `3011`
- **URL (Development):** `http://localhost:3011`
- **URL (Production):** `https://auth.mojo-institut.de`

**Zweck:**
- ✅ **Login-UI** mit Clerk (`/sign-in`, `/login` als Alias)
- ✅ **Signup-UI** mit Clerk (`/sign-up`)
- ✅ Callback-Handler (`/auth/callback`)
- ✅ Account-Management Dashboard
- ✅ Billing Dashboard
- ✅ Alle User-facing Seiten

**WICHTIG:** Port 3011 ist jetzt der **einzige Login-Port**! Alles ist konsolidiert.

## 🎯 KISS-Regel: Welcher Port für Login/Logout Redirects?

### ✅ RICHTIG: Port 3011 (apps/web - alles konsolidiert!)

Für Login/Logout Redirects **IMMER** Port 3011 verwenden:

```typescript
// ✅ RICHTIG (KISS Option 2)
const loginUrl = 'http://localhost:3011/sign-in';
const logoutUrl = 'http://localhost:3011/logout';
```

**Verfügbare Routes:**
- `/sign-in` - Login-Seite (neu, empfohlen)
- `/login` - Login-Alias (redirects zu `/sign-in`, für Rückwärtskompatibilität)
- `/sign-up` - Signup-Seite
- `/logout` - Logout-Endpoint
- `/auth/callback` - Callback-Handler
- `/dashboard`, `/profile`, `/billing`, etc. - Account-Management (nur für eingeloggte User)

### ❌ DEPRECATED: Port 3012 (web/)

Port 3012 (`auth.mojo/web/`) ist **veraltet** und sollte nicht mehr verwendet werden!

**Warum?**
- KISS Option 2: Alles wurde auf Port 3011 konsolidiert
- Port 3012 wird nicht mehr unterstützt
- Redirect zu Port 3012 führt möglicherweise zu Fehlern

### ❌ FALSCH: Port 3010 (Backend API)

```typescript
// ❌ FALSCH - API hat keine Login UI
const loginUrl = 'http://localhost:3010/login'; // Führt zu Redirect-Loop!
```

**Warum?**
- Port 3010 ist die **API** ohne UI
- Die `/login` Route auf Port 3010 redirectet zum Frontend (Port 3011)
- Direkter Redirect zu Port 3010 würde zu einem Redirect-Loop führen

## 📝 Verwendung in Code

### Für Login-Redirects:

```typescript
import { getAuthMojoLoginUrl } from '@/lib/auth-url';

// Gibt Port 3011 zurück (apps/web mit /sign-in Route)
const authLoginUrl = getAuthMojoLoginUrl();
const loginUrl = new URL('/sign-in', authLoginUrl);
// Result: http://localhost:3011/sign-in
```

### Für API-Calls:

```typescript
import { getAuthMojoApiUrl } from '@/lib/auth-url';

// Gibt Port 3010 zurück (Backend API)
const apiUrl = getAuthMojoApiUrl();
const validateUrl = `${apiUrl}/api/v1/auth/validate`;
// Result: http://localhost:3010/api/v1/auth/validate
```

## 🔄 Redirect-Flow (KISS Option 2)

```
1. User klickt auf "Einloggen" auf payments.mojo (Port 3001)
   ↓
2. Redirect zu: http://localhost:3011/sign-in (auth.mojo/apps/web)
   ↓
3. User meldet sich mit Clerk an
   ↓
4. auth.mojo/apps/web redirectet zurück zu: payments.mojo/auth/callback?token=...
   ↓
5. payments.mojo setzt Token als Cookie und redirectet zum Dashboard
```

## 📚 Weitere Informationen

- **API Dokumentation:** `/Users/g/MOJO/auth.mojo/apps/api/README.md`
- **Frontend Dokumentation:** `/Users/g/MOJO/auth.mojo/apps/web/README.md`
- **Port-Übersicht:** `/Users/g/MOJO/auth.mojo/PM2_PORTS.md`

## ⚠️ Migration von Port 3012 zu Port 3011

Wenn du noch Code hast, der Port 3012 verwendet:

1. **Ändere alle Redirects zu Port 3011:**
   ```typescript
   // ❌ ALT (veraltet)
   const loginUrl = 'http://localhost:3012/login';
   
   // ✅ NEU (KISS Option 2)
   const loginUrl = 'http://localhost:3011/sign-in';
   ```

2. **Verwende `/sign-in` statt `/login`** (oder nutze `/login` als Alias):
   ```typescript
   // ✅ Empfohlen
   const loginUrl = new URL('/sign-in', 'http://localhost:3011');
   
   // ✅ Funktioniert auch (Alias redirects zu /sign-in)
   const loginUrl = new URL('/login', 'http://localhost:3011');
   ```

3. **Alle Services wurden bereits aktualisiert:**
   - ✅ payments.mojo.frontend
   - ✅ pipeline.mojo
   - ✅ campus.mojo
   - ✅ platform.mojo (via auth-client)
   - ✅ auth-client package

## ✅ Aktuelle Implementierung (KISS Option 2)

Alle Services verwenden jetzt Port 3011:

```typescript
// payments.mojo.frontend
function getAuthMojoLoginUrl(): string {
  if (window.location.hostname === 'localhost') {
    return 'http://localhost:3011'; // apps/web mit /sign-in Route
  }
  return 'https://auth.mojo-institut.de';
}

// pipeline.mojo
function getAuthMojoUrl() {
  if (window.location.hostname === 'localhost') {
    return 'http://localhost:3011'; // apps/web mit /sign-in Route
  }
  return 'https://auth.mojo-institut.de';
}
```

**Alle Services sind konsistent! 🎉**
