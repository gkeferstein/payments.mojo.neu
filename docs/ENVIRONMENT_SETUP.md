# Environment Variables Setup Guide

Vollständige Anleitung für alle Environment-Variablen in payments.mojo.

## Übersicht

payments.mojo benötigt Environment-Variablen in **zwei Bereichen**:

1. **Backend** (`/` Root-Verzeichnis) - `.env` Datei
2. **Frontend** (`/order-hub-admin`) - `.env.local` Datei

---

## Backend Environment Variables

**Datei:** `.env` (im Root-Verzeichnis)  
**Vorlage:** `env.example`

### 1. Service-to-Service Authentication

```bash
# API Key für externe Services (z.B. accounts.mojo)
# Generiere mit: openssl rand -hex 32
# WICHTIG: Muss mit PAYMENTS_API_KEY in accounts.mojo übereinstimmen!
SERVICE_API_KEY=CHANGE_ME_TO_SECURE_KEY
```

**Wo setzen:**
- **payments.mojo:** `.env` im Root
- **accounts.mojo:** Als `PAYMENTS_API_KEY` in dessen `.env`

**Generierung:**
```bash
openssl rand -hex 32
```

---

### 2. Webhooks zu accounts.mojo

```bash
# URL für Webhooks an accounts.mojo
WEBHOOK_URL_ACCOUNTS=https://accounts.mojo-institut.de/api/v1/webhooks/payments

# Webhook Secret für HMAC-Signatur
# Generiere mit: openssl rand -hex 32
# WICHTIG: Muss mit WEBHOOK_SECRET_PAYMENTS in accounts.mojo übereinstimmen!
WEBHOOK_SECRET_ACCOUNTS=CHANGE_ME_SHARED_SECRET
```

**Wo setzen:**
- **payments.mojo:** `.env` im Root
- **accounts.mojo:** Als `WEBHOOK_SECRET_PAYMENTS` in dessen `.env`

**Generierung:**
```bash
openssl rand -hex 32
```

**Optional (Webhook-Konfiguration):**
```bash
# Webhook Timeout in ms (default: 5000)
WEBHOOK_TIMEOUT_MS=5000

# Webhook Retry-Versuche (default: 3)
WEBHOOK_RETRIES=3
```

---

## Frontend Environment Variables

**Datei:** `.env.local` (im `order-hub-admin` Verzeichnis)  
**Vorlage:** Siehe `order-hub-admin/ENV-SETUP.md`

### 1. Accounts.mojo Integration (optional)

```bash
# URL zu accounts.mojo für Navigation-Links
# Wird verwendet für "Mein Konto" Link in der Sidebar
NEXT_PUBLIC_ACCOUNTS_URL=https://accounts.mojo-institut.de
```

**Wo setzen:**
- **payments.mojo Frontend:** `.env.local` im `order-hub-admin` Verzeichnis

**Standardwert:** Falls nicht gesetzt, wird `https://accounts.mojo-institut.de` verwendet.

---

## Setup-Schritte

### Schritt 1: Backend Secrets generieren

```bash
cd /Users/g/MOJO/payments.mojo

# SERVICE_API_KEY generieren
SERVICE_API_KEY=$(openssl rand -hex 32)
echo "SERVICE_API_KEY=$SERVICE_API_KEY"

# WEBHOOK_SECRET_ACCOUNTS generieren
WEBHOOK_SECRET=$(openssl rand -hex 32)
echo "WEBHOOK_SECRET_ACCOUNTS=$WEBHOOK_SECRET"
```

### Schritt 2: Backend .env erstellen/aktualisieren

```bash
cd /Users/g/MOJO/payments.mojo

# Falls .env nicht existiert, kopiere von env.example
cp env.example .env

# Füge die generierten Secrets hinzu (oder editiere .env manuell)
# SERVICE_API_KEY=...
# WEBHOOK_URL_ACCOUNTS=https://accounts.mojo-institut.de/api/v1/webhooks/payments
# WEBHOOK_SECRET_ACCOUNTS=...
```

### Schritt 3: Frontend .env.local erstellen/aktualisieren

```bash
cd /Users/g/MOJO/payments.mojo/order-hub-admin

# Erstelle .env.local (falls nicht vorhanden)
cat >> .env.local << 'EOF'
NEXT_PUBLIC_ACCOUNTS_URL=https://accounts.mojo-institut.de
EOF
```

### Schritt 4: accounts.mojo konfigurieren

In **accounts.mojo** müssen die **gleichen Secrets** gesetzt werden:

```bash
# In accounts.mojo/.env
PAYMENTS_API_KEY=<GLEICHER_WERT_WIE_SERVICE_API_KEY>
WEBHOOK_SECRET_PAYMENTS=<GLEICHER_WERT_WIE_WEBHOOK_SECRET_ACCOUNTS>
```

---

## Staging/Production Setup

### Staging

```bash
# Backend .env (auf Staging-Server)
SERVICE_API_KEY=<staging_key>
WEBHOOK_URL_ACCOUNTS=https://accounts.staging.mojo-institut.de/api/v1/webhooks/payments
WEBHOOK_SECRET_ACCOUNTS=<staging_webhook_secret>

# Frontend .env.local (wird beim Docker-Build gesetzt)
NEXT_PUBLIC_ACCOUNTS_URL=https://accounts.staging.mojo-institut.de
```

### Production

```bash
# Backend .env (auf Production-Server)
SERVICE_API_KEY=<production_key>
WEBHOOK_URL_ACCOUNTS=https://accounts.mojo-institut.de/api/v1/webhooks/payments
WEBHOOK_SECRET_ACCOUNTS=<production_webhook_secret>

# Frontend .env.local (wird beim Docker-Build gesetzt)
NEXT_PUBLIC_ACCOUNTS_URL=https://accounts.mojo-institut.de
```

---

## Verifikation

### Backend Secrets prüfen

```bash
# Prüfe ob SERVICE_API_KEY gesetzt ist
cd /Users/g/MOJO/payments.mojo
grep SERVICE_API_KEY .env

# Prüfe ob WEBHOOK_SECRET_ACCOUNTS gesetzt ist
grep WEBHOOK_SECRET_ACCOUNTS .env
```

### Frontend Secrets prüfen

```bash
# Prüfe ob NEXT_PUBLIC_ACCOUNTS_URL gesetzt ist
cd /Users/g/MOJO/payments.mojo/order-hub-admin
grep NEXT_PUBLIC_ACCOUNTS_URL .env.local
```

### API-Endpoints testen

```bash
# Teste payments-status Endpoint (benötigt SERVICE_API_KEY)
curl -H "Authorization: Bearer $SERVICE_API_KEY" \
  "http://localhost:3000/api/v1/me/payments-status?clerkUserId=user_123&tenantId=tenant_456"
```

---

## Troubleshooting

### Problem: Webhooks werden nicht empfangen

**Lösung:**
1. Prüfe ob `WEBHOOK_URL_ACCOUNTS` korrekt gesetzt ist
2. Prüfe ob `WEBHOOK_SECRET_ACCOUNTS` in beiden Services identisch ist
3. Prüfe Logs: `docker compose logs -f api | grep webhook`

### Problem: "Mein Konto" Link funktioniert nicht

**Lösung:**
1. Prüfe ob `NEXT_PUBLIC_ACCOUNTS_URL` in `.env.local` gesetzt ist
2. Frontend neu bauen: `cd order-hub-admin && npm run build`

### Problem: API-Aufrufe von accounts.mojo schlagen fehl

**Lösung:**
1. Prüfe ob `SERVICE_API_KEY` in beiden Services identisch ist
2. Prüfe ob der Header korrekt gesetzt ist: `Authorization: Bearer <SERVICE_API_KEY>`

---

## Sicherheitshinweise

⚠️ **WICHTIG:**
- `.env` und `.env.local` **niemals committen** (sind in `.gitignore`)
- Secrets **nie** in Code oder Logs ausgeben
- Für Staging/Production **verschiedene Secrets** verwenden
- Secrets regelmäßig rotieren (z.B. alle 90 Tage)

---

## Weitere Dokumentation

- **Backend env.example:** `/env.example`
- **Frontend ENV-SETUP:** `/order-hub-admin/ENV-SETUP.md`
- **Service Integration:** `/docs/SERVICE_INTEGRATION.md`




