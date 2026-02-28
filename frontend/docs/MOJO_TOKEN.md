# MOJO Token - Authentifizierung im MOJO Ökosystem

## Übersicht

Das MOJO-Ökosystem verwendet einen eigenen JWT-Token anstelle des Clerk-Tokens für die Authentifizierung zwischen den Apps.

## Warum eigene Tokens?

### Das Problem mit Clerk-Tokens

| Aspekt | Clerk-Token | Problem |
|--------|-------------|---------|
| Gültigkeit | 60 Sekunden | Nach 1 Min Inaktivität → Redirect zu auth.mojo |
| UX | Schlecht | Ständige Unterbrechungen beim Arbeiten |
| Navigation | Problematisch | Wechsel zwischen Apps startet Auth-Flow |

### Die Lösung: MOJO-Token

| Aspekt | MOJO-Token | Vorteil |
|--------|------------|---------|
| Gültigkeit | 24 Stunden | Ganztägiges Arbeiten ohne Unterbrechung |
| UX | Gut | Nahtlose Navigation zwischen Apps |
| Kontrolle | Eigene Signatur | Volle Kontrolle über Token-Inhalt |

## Token-Vergleich

### Clerk-Token (vorher)

```
Header: { "alg": "RS256", "typ": "JWT" }
Payload: {
  "sub": "user_2abc...",      // Clerk User ID
  "iss": "https://clerk.xxx", // Clerk Issuer
  "exp": 1699999999,          // +60 Sekunden
  "iat": 1699999939,
  "azp": "...",               // Authorized party
  "sid": "sess_..."           // Session ID
}
Signatur: [Clerk Secret Key]
```

### MOJO-Token (jetzt)

```
Header: { "alg": "HS256", "typ": "JWT" }
Payload: {
  "sub": "user_2abc...",       // Clerk User ID (unverändert)
  "iss": "auth.mojo",          // MOJO Issuer
  "aud": "mojo-ecosystem",     // MOJO Audience
  "exp": 1700086339,           // +24 Stunden
  "iat": 1699999939,
  "email": "user@example.com",
  "firstName": "Max",
  "lastName": "Mustermann",
  "avatarUrl": "https://...",
  "is_platform_admin": false,
  "org": {                     // Optional
    "id": "org_...",
    "role": "admin",
    "slug": "my-org"
  }
}
Signatur: [INTERNAL_API_SECRET]
```

## Token-Exchange Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         TOKEN-EXCHANGE FLOW                                  │
└─────────────────────────────────────────────────────────────────────────────┘

1. User öffnet App (z.B. payments.mojo)
   │
   ▼
2. Kein Token → Redirect zu auth.mojo/login
   │
   ▼
3. User loggt sich bei Clerk ein
   │
   ▼
4. Clerk gibt JWT zurück (60s gültig)
   │
   ▼
5. auth.mojo/callback ruft /auth/exchange auf
   │
   ├─── Clerk-Token ───▶ auth.mojo API
   │
   │    auth.mojo:
   │    a) Verifiziert Clerk-Token
   │    b) Lädt User aus Datenbank
   │    c) Erstellt MOJO-Token (24h)
   │
   ◀─── MOJO-Token ────┤
   │
   ▼
6. Redirect zu App mit MOJO-Token
   │
   ▼
7. App speichert MOJO-Token in Cookie
   │
   ▼
8. Alle API-Calls verwenden MOJO-Token
   │
   ▼
9. Nach 24h: Token abgelaufen → Zurück zu Schritt 2
```

## API Endpoint

### POST /api/v1/auth/exchange

Tauscht Clerk-Token gegen MOJO-Token.

**Request:**
```json
{
  "clerkToken": "eyJhbGciOiJSUzI1NiIs..."
}
```

**Response (Erfolg):**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "expiresIn": 86400,
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "firstName": "Max",
    "lastName": "Mustermann",
    "avatarUrl": "https://...",
    "isPlatformAdmin": false
  }
}
```

**Response (Fehler):**
```json
{
  "error": "Unauthorized",
  "message": "Invalid Clerk token"
}
```

## Token-Verifizierung

Die `verifyToken` Funktion in auth.mojo akzeptiert **beide** Token-Typen:

```typescript
// Automatische Erkennung
if (isMojoToken(token)) {
  // MOJO-Token verifizieren (24h)
  const result = await verifyMojoToken(token);
} else {
  // Clerk-Token verifizieren (60s) - Legacy Fallback
  const result = await verifyClerkToken(token);
}
```

### Erkennungskriterien

Ein Token ist ein MOJO-Token wenn:
- `iss` (Issuer) = `"auth.mojo"`
- `aud` (Audience) = `"mojo-ecosystem"`

## Sicherheitsaspekte

### Token-Signierung

| Aspekt | Implementierung |
|--------|-----------------|
| Algorithmus | HS256 (HMAC-SHA256) |
| Secret | `INTERNAL_API_SECRET` aus Environment |
| Minimum-Länge | 32 Zeichen empfohlen |

### Sicherheitsmaßnahmen

1. **Token-Validierung**
   - Signatur wird bei jedem Request geprüft
   - Expiration wird geprüft
   - Issuer und Audience werden geprüft

2. **Sichere Speicherung**
   - Cookie mit `HttpOnly` (in Production)
   - Cookie mit `Secure` (HTTPS)
   - `SameSite=Lax` oder `Strict`

3. **Audit-Logging**
   - Jeder Token-Exchange wird geloggt
   - IP-Adresse und User-Agent werden erfasst

## Token-Revocation

MOJO-Tokens können vorzeitig invalidiert werden:

### API Endpoints

```bash
# Einzelnen Token revoken (bei Logout)
POST /api/v1/auth/revoke
Authorization: Bearer <token>

# Alle Tokens eines Users revoken (bei Passwort-Änderung)
POST /api/v1/auth/revoke-all
Authorization: Bearer <token>
```

### Wann wird revoked?

| Aktion | Effekt |
|--------|--------|
| Logout | Aktueller Token wird blacklisted |
| Passwort-Änderung | ALLE User-Tokens werden invalidiert |
| Session-Revoke | Spezifischer Token wird blacklisted |
| Account-Sperrung | ALLE User-Tokens werden invalidiert |

### Implementierung

```typescript
// Token revoken
import { revokeToken, revokeAllUserTokens } from './services/token-revocation.service.js';

// Einzelnen Token
await revokeToken(token, expiresAt, clerkUserId);

// Alle User-Tokens
const count = await revokeAllUserTokens(clerkUserId);
```

## Rate Limiting

Token-Exchange ist gegen Brute-Force geschützt:

| Parameter | Default | Environment Variable |
|-----------|---------|---------------------|
| Max Requests | 10 | `TOKEN_EXCHANGE_RATE_LIMIT_MAX` |
| Fenster | 60s | `TOKEN_EXCHANGE_RATE_LIMIT_WINDOW_MS` |

**Response bei Überschreitung (429):**
```json
{
  "error": "Too Many Requests",
  "message": "Rate limit exceeded. Try again in 45 seconds.",
  "retryAfter": 45
}
```

## Konfiguration

### Environment Variables

```bash
# auth.mojo/.env

# Pflicht: Secret für Token-Signierung (min. 16 Zeichen)
INTERNAL_API_SECRET=min-32-zeichen-langer-geheimer-schluessel

# Token-Gültigkeit in Stunden (default: 24)
MOJO_TOKEN_TTL_HOURS=24

# Rate Limiting für Token Exchange (Brute-Force-Schutz)
TOKEN_EXCHANGE_RATE_LIMIT_MAX=10        # Max Requests pro Fenster
TOKEN_EXCHANGE_RATE_LIMIT_WINDOW_MS=60000  # Fenster in Millisekunden
```

### Token-TTL Empfehlungen

| Szenario | TTL | Environment |
|----------|-----|-------------|
| B2C (Standard) | 24h | `MOJO_TOKEN_TTL_HOURS=24` |
| B2B (Business) | 168h (7 Tage) | `MOJO_TOKEN_TTL_HOURS=168` |
| High Security | 1h | `MOJO_TOKEN_TTL_HOURS=1` |
| Platform Admin | 8h | `MOJO_TOKEN_TTL_HOURS=8` |

## Migration

### Für bestehende Apps

Die Migration ist **transparent**:

1. Cookie-Name bleibt: `auth_mojo_token`
2. Authorization-Header bleibt: `Bearer <token>`
3. API-Kompatibilität: 100%

### Was sich ändert

| Aspekt | Vorher | Nachher |
|--------|--------|---------|
| Token-Herkunft | Clerk | auth.mojo |
| Token-Gültigkeit | 60s | 24h |
| Re-Auth nach | 1 Minute | 24 Stunden |
| Token-Inhalt | Clerk Claims | MOJO Claims |

## Troubleshooting

### Token wird nicht akzeptiert

1. **Prüfe Token-Format:**
   ```bash
   # Token dekodieren (ohne Verifizierung)
   echo "TOKEN" | cut -d. -f2 | base64 -d 2>/dev/null | jq .
   ```

2. **Prüfe Issuer/Audience:**
   - `iss` muss `"auth.mojo"` sein
   - `aud` muss `"mojo-ecosystem"` sein

3. **Prüfe Expiration:**
   - `exp` muss in der Zukunft liegen

### Exchange schlägt fehl

1. **401 Unauthorized:** Clerk-Token ungültig oder abgelaufen
2. **404 Not Found:** User nicht in auth.mojo DB registriert
3. **500 Internal Error:** `INTERNAL_API_SECRET` nicht gesetzt

### Fallback auf Clerk-Token

Wenn der Exchange fehlschlägt, wird der Clerk-Token als Fallback verwendet:
- Gültigkeit: nur 60 Sekunden
- Log-Warnung: `Token-Exchange fehlgeschlagen, verwende Clerk-Token`

## Changelog

| Version | Datum | Änderung |
|---------|-------|----------|
| 1.0.0 | 2026-01-07 | Initial: MOJO-Token mit 24h Gültigkeit |

