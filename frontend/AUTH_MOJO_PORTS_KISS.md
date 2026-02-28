# auth.mojo Port-Konfiguration - KISS Übersicht

## 🎯 Was läuft wo? (Die Wahrheit)

### Port 3010: API Backend (`apps/api`)
- **Was:** REST API für Service-to-Service Kommunikation
- **Routes:** `/api/v1/*`, `/health`, `/metrics`
- **NICHT:** Login-UI, keine User-Seiten

### Port 3011: Account Dashboard (`apps/web`)
- **Was:** Account-Management Dashboard (für eingeloggte User)
- **Routes:** `/dashboard`, `/billing`, `/profile`, `/preferences`, `/sign-up`
- **WICHTIG:** Hat **KEINE** `/login` Route!
- **Zweck:** Verwaltung nach dem Login

### Port 3012: Login-UI (`web/`)
- **Was:** Login/Signup UI mit Clerk (für ALLE Services)
- **Routes:** `/login`, `/logout`, `/signup`, `/callback`, `/create-organization`
- **Zweck:** Zentraler Login-Point für das gesamte MOJO-Ökosystem

## ✅ KISS-Regel für Redirects

```
Login/Logout Redirects → IMMER Port 3012
Account-Management → Port 3011 (nur für eingeloggte User)
API-Calls → Port 3010
```

## 📝 Code-Beispiel (wie pipeline.mojo)

```typescript
// ✅ RICHTIG für Login
function getAuthMojoLoginUrl(): string {
  if (window.location.hostname === 'localhost') {
    return 'http://localhost:3012'; // web/ - hat /login Route
  }
  return 'https://auth.mojo-institut.de';
}

// ✅ RICHTIG für Account-Management (nur für eingeloggte User)
function getAuthMojoAccountUrl(): string {
  if (window.location.hostname === 'localhost') {
    return 'http://localhost:3011'; // apps/web - Account Dashboard
  }
  return 'https://auth.mojo-institut.de';
}
```

## 🔍 Warum die Verwirrung?

1. **Docker vs. Development:** 
   - Docker-Compose hat falsche Port-Zuweisungen (Docker-Bug)
   - In Development laufen die Services direkt mit ihren package.json Ports

2. **Zwei verschiedene Frontend-Services:**
   - `apps/web` = Account Dashboard (Port 3011) - hat KEINE Login-Seite
   - `web/` = Login-UI (Port 3012) - hat Login-Seite

3. **Pipeline.mojo macht es richtig:**
   - Verwendet Port 3012 für Login-Redirects ✅
   - Das ist der richtige Weg!

## ⚠️ Häufige Fehler

### ❌ FALSCH: Port 3011 für Login
```typescript
// apps/web hat KEINE /login Route!
const loginUrl = 'http://localhost:3011/login'; // 404 Fehler!
```

### ✅ RICHTIG: Port 3012 für Login
```typescript
// web/ hat /login Route!
const loginUrl = 'http://localhost:3012/login'; // Funktioniert!
```

## 🚀 Lösung für payments.mojo

Alle Login-Redirects sollten zu **Port 3012** gehen, genau wie bei pipeline.mojo.

**Aktueller Stand:**
- ✅ `getAuthMojoLoginUrl()` gibt Port 3012 zurück
- ✅ Middleware redirectet zu Port 3012
- ✅ Sign-In Page redirectet zu Port 3012
- ✅ LandingNavigation redirectet zu Port 3012

**Das sollte jetzt funktionieren! 🎉**
