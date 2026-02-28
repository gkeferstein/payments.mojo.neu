# Login/Logout Flow Analyse

## Aktuelle Implementierung - Probleme & Duplikationen

### 🔴 Problem 1: Zwei Token-Management-Systeme

**Duplikation:**
- `src/lib/auth.ts` - Eigene Token-Funktionen (`getToken()`, `setToken()`, `clearToken()`)
- `src/contexts/AuthProvider.tsx` - Eigene Token-Funktionen (`getStoredToken()`, `storeToken()`, `clearStoredToken()`)

**Beide machen dasselbe:**
- Token in localStorage speichern
- Token als Cookie setzen
- Token löschen

### 🔴 Problem 2: Zwei Logout-Implementierungen

**Duplikation:**
- `src/lib/auth.ts` → `logout()` - Redirect zu auth.mojo/logout
- `src/contexts/AuthProvider.tsx` → `logout()` - Redirect zu auth.mojo/logout

**Beide machen dasselbe:**
- Token clearen
- Redirect zu auth.mojo/logout

### 🔴 Problem 3: Mock Auth Logout unnötig komplex

**Aktuell:**
```typescript
// AuthProvider.tsx logout()
clearStoredToken();
clearCookies();
setUser(null);
window.location.href = `${authUrl}/logout?redirect_uri=${redirectUri}`;
```

**Problem:** Mock Auth sollte NICHT zu auth.mojo/logout redirecten, sondern einfach nur:
- Token clearen
- User state clearen
- Optional: Redirect zu /landing oder /sign-in

### 🔴 Problem 4: Callback-Seite dupliziert Token-Storage

**Aktuell:**
- `src/app/auth/callback/page.tsx` speichert Token manuell:
  ```typescript
  localStorage.setItem('auth_mojo_token', token);
  document.cookie = `auth_mojo_token=${token}; ...`;
  ```
- `AuthProvider` macht das auch in `storeToken()`

**Problem:** Zwei Stellen, die dasselbe tun.

### 🔴 Problem 5: Komplexe Mock vs Real Logic

**Überall verteilt:**
- Middleware: `DEV_MOCK_AUTH` Check
- AuthProvider: `isDevMockAuthEnabled()` Check
- `fetchBackendUserData`: `isMockToken()` Check
- `getToken`: Cookie-Fallback für Mock

**Problem:** Logik ist überall verteilt, schwer zu verstehen.

---

## Aktuelle Flows

### MOCK AUTH FLOW (DEV_MOCK_AUTH=true)

```
1. User besucht protected route
   ↓
2. Middleware: Kein Token? → Setze MOCK_TOKEN in Cookie
   ↓
3. AuthProvider mountet
   ↓
4. getToken(): Liest aus localStorage (oder Cookie-Fallback)
   ↓
5. fetchBackendUserData(): 
   - Erkennt Mock Token
   - Gibt MOCK_AUTH_RESPONSE zurück (kein API-Call)
   ↓
6. User ist eingeloggt
   ↓
7. Logout:
   - Cleared Token (localStorage + Cookie)
   - Cleared User State
   - Redirect zu auth.mojo/logout ❌ (UNNÖTIG für Mock!)
   - auth.mojo/logout → Frontend → Redirect zurück
```

**Probleme:**
- Logout redirect zu auth.mojo ist unnötig für Mock
- Sollte einfach nur Token clearen und zu /landing redirecten

### REAL AUTH FLOW (DEV_MOCK_AUTH=false)

```
1. User besucht protected route
   ↓
2. Middleware: Kein Token? → Redirect zu auth.mojo/login
   ↓
3. auth.mojo/login → Frontend (Port 3011) mit Clerk
   ↓
4. User loggt sich bei Clerk ein
   ↓
5. auth.mojo/callback:
   - Holt JWT Token von Clerk
   - Redirect zu payments.mojo/auth/callback?token=...
   ↓
6. payments.mojo/auth/callback:
   - Speichert Token in localStorage
   - Speichert Token als Cookie
   - Redirect zu /dashboard
   ↓
7. AuthProvider mountet:
   - Liest Token aus localStorage
   - Ruft Backend API /auth/me auf
   - Backend validiert Token mit auth.mojo
   - Setzt User State
   ↓
8. User ist eingeloggt
   ↓
9. Logout:
   - Cleared Token (localStorage + Cookie)
   - Cleared User State
   - Redirect zu auth.mojo/logout
   - auth.mojo/logout → Frontend (Port 3011)
   - Frontend: Clerk signOut()
   - Frontend: Redirect zu redirect_uri (payments.mojo)
```

**Probleme:**
- Zwei Callback-Seiten (auth.mojo + payments.mojo)
- Token wird zweimal gespeichert (Callback + AuthProvider)
- Komplexer Redirect-Flow

---

## Vereinfachungsvorschläge

### ✅ Lösung 1: Einheitliches Token-Management

**Entfernen:** `src/lib/auth.ts` (oder nur für Legacy behalten)

**Verwenden:** Nur `AuthProvider` Token-Funktionen

**Vorteil:**
- Eine Quelle der Wahrheit
- Weniger Duplikation

### ✅ Lösung 2: Vereinfachter Mock Logout

**Aktuell:**
```typescript
logout() {
  clearToken();
  window.location.href = `${authUrl}/logout?redirect_uri=...`;
}
```

**Vorschlag:**
```typescript
logout() {
  clearToken();
  setUser(null);
  
  if (isDevMockAuthEnabled()) {
    // Mock: Einfach zu /landing redirecten
    window.location.href = '/landing';
  } else {
    // Real: Zu auth.mojo/logout redirecten
    window.location.href = `${authUrl}/logout?redirect_uri=...`;
  }
}
```

### ✅ Lösung 3: Callback nutzt AuthProvider

**Aktuell:** Callback speichert Token manuell

**Vorschlag:** Callback nutzt `storeToken()` aus AuthProvider

```typescript
// auth/callback/page.tsx
import { storeToken } from '@/contexts/AuthProvider';

// ...
storeToken(token);
router.push('/dashboard');
```

### ✅ Lösung 4: Zentrale Mock-Auth-Logik

**Vorschlag:** Alle Mock-Checks in eine Datei:

```typescript
// src/lib/auth-config.ts
export const authConfig = {
  isMockEnabled: () => process.env.DEV_MOCK_AUTH === 'true',
  getMockToken: () => MOCK_TOKEN,
  getMockUser: () => MOCK_AUTH_RESPONSE,
  // ...
};
```

**Verwenden überall:**
```typescript
import { authConfig } from '@/lib/auth-config';

if (authConfig.isMockEnabled()) {
  // Mock logic
}
```

### ✅ Lösung 5: Vereinfachter Callback-Flow

**Option A: Token direkt in URL-Parameter setzen**
- auth.mojo/callback → payments.mojo/auth/callback?token=...
- AuthProvider erkennt Token in URL
- Speichert automatisch
- Redirect zu Dashboard

**Option B: Token über PostMessage**
- auth.mojo/callback → postMessage mit Token
- payments.mojo empfängt Token
- Speichert automatisch

**Option C: Token in Fragment (#token=...)**
- Sicherer (nicht in Server-Logs)
- AuthProvider liest aus Fragment

---

## Empfohlene Refactoring-Reihenfolge

1. **Token-Management vereinheitlichen**
   - `auth.ts` Funktionen entfernen oder auf AuthProvider umstellen
   - Alle Stellen aktualisieren

2. **Mock Logout vereinfachen**
   - Kein Redirect zu auth.mojo für Mock
   - Einfach Token clearen + zu /landing

3. **Callback vereinfachen**
   - Nutzt AuthProvider `storeToken()`
   - Keine manuelle localStorage/Cookie-Manipulation

4. **Mock-Logik zentralisieren**
   - Alle Checks in `auth-config.ts`
   - Einfacher zu verstehen und zu testen

5. **Code aufräumen**
   - Unbenutzte Funktionen entfernen
   - Kommentare aktualisieren

---

## Zusammenfassung

**Hauptprobleme:**
- ❌ Zwei Token-Management-Systeme
- ❌ Zwei Logout-Implementierungen  
- ❌ Mock Logout zu komplex
- ❌ Callback dupliziert Token-Storage
- ❌ Mock-Logik überall verteilt

**Lösung:**
- ✅ Einheitliches Token-Management (nur AuthProvider)
- ✅ Vereinfachter Mock Logout (kein auth.mojo Redirect)
- ✅ Callback nutzt AuthProvider
- ✅ Zentrale Mock-Logik
- ✅ Code aufräumen

