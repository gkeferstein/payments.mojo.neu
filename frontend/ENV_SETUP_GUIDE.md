# Environment Variables Setup Guide

## Übersicht

Dieses Dokument beschreibt die korrekten Environment-Variablen für payments.mojo (Backend und Frontend) und deren Abhängigkeiten zu anderen MOJO-Services.

> **Hinweis:** Dieses Dokument ist für beide Services (Backend und Frontend) relevant, da sie eng zusammenarbeiten.

---

## 🔐 Wichtige Naming-Konventionen

### Service-to-Service Authentication

**Problem:** Verschiedene Services verwenden unterschiedliche Namen für das gleiche Secret.

**Lösung:** Einheitliche Naming-Konvention:

| Service | Variable Name | Beschreibung |
|---------|---------------|--------------|
| **auth.mojo** | `INTERNAL_API_SECRET` | Secret für interne API-Calls (Service-to-Service) |
| **payments.mojo** | `AUTH_INTERNAL_SECRET` | **MUSS** mit `INTERNAL_API_SECRET` in auth.mojo übereinstimmen |
| **account.mojo** | `AUTH_INTERNAL_SECRET` | **MUSS** mit `INTERNAL_API_SECRET` in auth.mojo übereinstimmen |
| **Andere Services** | `AUTH_INTERNAL_SECRET` | **MUSS** mit `INTERNAL_API_SECRET` in auth.mojo übereinstimmen |

**⚠️ WICHTIG:** Alle Services, die auth.mojo verwenden, müssen das **gleiche Secret** haben!

---

## 📋 Service-Konfigurationen

### 1. auth.mojo (Port 3010)

**Datei:** `/Users/g/MOJO/auth.mojo/.env`

```bash
# Server
PORT=3010
NODE_ENV=development

# Database
DATABASE_URL=postgresql://auth:auth_password@localhost:5432/auth_db

# Clerk
CLERK_SECRET_KEY=sk_test_xxxx
CLERK_PUBLISHABLE_KEY=pk_test_xxxx
CLERK_WEBHOOK_SECRET=whsec_xxxx

# Internal API Secret (für Service-to-Service Kommunikation)
# ⚠️ WICHTIG: Dieses Secret wird von allen anderen Services verwendet!
INTERNAL_API_SECRET=dev_internal_secret_min_16_chars

# Frontend URL (optional)
AUTH_FRONTEND_URL=http://localhost:3011
```

**Wichtig:**
- `INTERNAL_API_SECRET` ist das **Master-Secret** für Service-to-Service Auth
- Alle anderen Services müssen dieses Secret in ihrer `AUTH_INTERNAL_SECRET` Variable haben

---

### 2. payments.mojo (Port 3000)

**Datei:** `/Users/g/MOJO/payments.mojo/.env`

```bash
# Server
PORT=3000
NODE_ENV=development

# Database
DB_PORT=5432
DB_NAME=order_hub
DB_USER=order_hub_user
DB_PASSWORD=CHANGE_ME_MIN_32_CHARACTERS_STRONG_PASSWORD

# Security Secrets
API_KEY_SECRET=local-dev-secret-key-minimum-32-characters-long
JWT_SECRET=local-dev-jwt-secret-minimum-32-characters-long
CALLBACK_SECRET=local-dev-callback-secret-32-characters

# Stripe
STRIPE_SECRET_KEY=sk_test_xxxx
STRIPE_WEBHOOK_SECRET=whsec_xxxx

# Auth.mojo Configuration
# ⚠️ WICHTIG: URL zu auth.mojo API
AUTH_API_URL=http://localhost:3010/api/v1

# ⚠️ WICHTIG: Muss mit INTERNAL_API_SECRET in auth.mojo übereinstimmen!
AUTH_INTERNAL_SECRET=dev_internal_secret_min_16_chars

# Timeout & Retry
AUTH_TIMEOUT_MS=5000
AUTH_RETRY_ATTEMPTS=2

# Service-to-Service (für externe Services wie accounts.mojo)
SERVICE_API_KEY=CHANGE_ME_TO_SECURE_KEY

# Webhooks
WEBHOOK_URL_ACCOUNTS=http://localhost:4000/api/v1/webhooks/payments
WEBHOOK_SECRET_ACCOUNTS=dev_webhook_secret_payments
```

**Wichtig:**
- `AUTH_INTERNAL_SECRET` **MUSS** identisch mit `INTERNAL_API_SECRET` in auth.mojo sein
- `AUTH_API_URL` zeigt auf auth.mojo API (Port 3010)

---

### 3. payments.mojo.frontend (Port 3001)

**Datei:** `/Users/g/MOJO/payments.mojo.frontend/.env.local`

```bash
# Backend API URL
NEXT_PUBLIC_API_URL=http://localhost:3000/api/v1

# Auth.mojo URL (für Login/Logout Redirects)
# ⚠️ WICHTIG: Dies ist die URL zum auth.mojo Backend (Port 3010)
NEXT_PUBLIC_AUTH_MOJO_URL=http://localhost:3010

# Legacy (wird noch verwendet, sollte aber NEXT_PUBLIC_AUTH_MOJO_URL sein)
NEXT_PUBLIC_AUTH_URL=http://localhost:3010

# Development Mode
DEV_MOCK_AUTH=false
NEXT_PUBLIC_DEV_MOCK_AUTH=false

# Environment
NODE_ENV=development
```

**Wichtig:**
- `NEXT_PUBLIC_AUTH_MOJO_URL` zeigt auf auth.mojo (Port 3010)
- Kein Secret nötig (Frontend macht keine Service-to-Service Calls)

---

### 4. account.mojo

**Datei:** `/Users/g/MOJO/account.mojo/.env`

```bash
# Database
DATABASE_URL=postgresql://accounts:change_me_in_production@db:5432/accounts_db

# Auth.mojo Configuration
# ⚠️ WICHTIG: URL zu auth.mojo API
AUTH_API_URL=http://localhost:3010/api/v1

# ⚠️ WICHTIG: Muss mit INTERNAL_API_SECRET in auth.mojo übereinstimmen!
AUTH_INTERNAL_SECRET=dev_internal_secret_min_16_chars

# Frontend
FRONTEND_URL=http://localhost:4000
NEXT_PUBLIC_API_URL=http://localhost:4000
NEXT_PUBLIC_AUTH_MOJO_URL=http://localhost:3010

# External Services
PAYMENTS_API_URL=http://localhost:3000/api/v1
PAYMENTS_API_KEY=  # Muss mit SERVICE_API_KEY in payments.mojo übereinstimmen!

HELP_API_URL=http://localhost:5000/api/v1
HELP_API_KEY=  # Muss mit SERVICE_API_KEY in help.mojo übereinstimmen!

CRM_API_URL=http://localhost:6000/api
CRM_API_KEY=  # Muss mit SERVICE_API_KEY in kontakte.mojo übereinstimmen!

# Webhook Secrets
WEBHOOK_SECRET_PAYMENTS=dev_webhook_secret_payments  # Muss mit WEBHOOK_SECRET_ACCOUNTS in payments.mojo übereinstimmen!
WEBHOOK_SECRET_CRM=dev_webhook_secret_crm
```

**Wichtig:**
- `AUTH_INTERNAL_SECRET` **MUSS** identisch mit `INTERNAL_API_SECRET` in auth.mojo sein
- `PAYMENTS_API_KEY` **MUSS** identisch mit `SERVICE_API_KEY` in payments.mojo sein
- Webhook Secrets müssen zwischen Services übereinstimmen

---

## 🔗 Service-Abhängigkeiten

### Authentication Flow

```
┌─────────────────┐
│  Frontend Apps  │
│ (payments, etc) │
└────────┬────────┘
         │ Redirects to
         ▼
┌─────────────────┐
│   auth.mojo     │ ◄─── INTERNAL_API_SECRET
│   (Port 3010)   │
└────────┬────────┘
         │ Token Verification
         ▼
┌─────────────────┐
│ Backend Services│
│ (payments, etc) │
└─────────────────┘
    AUTH_INTERNAL_SECRET (muss mit INTERNAL_API_SECRET übereinstimmen)
```

### Service-to-Service Communication

```
┌─────────────────────┐
│  payments.mojo      │
│  SERVICE_API_KEY    │
└──────────┬──────────┘
           │
           ▼
┌─────────────────────┐
│   account.mojo      │
│  PAYMENTS_API_KEY   │ (muss mit SERVICE_API_KEY übereinstimmen)
└─────────────────────┘
```

---

## ✅ Checkliste für lokale Entwicklung

### 1. auth.mojo Setup
- [ ] `INTERNAL_API_SECRET` gesetzt (z.B. `dev_internal_secret_min_16_chars`)
- [ ] `AUTH_API_URL` in auth.mojo ist korrekt (Port 3010)

### 2. payments.mojo Setup
- [ ] `AUTH_API_URL=http://localhost:3010/api/v1`
- [ ] `AUTH_INTERNAL_SECRET` **identisch** mit `INTERNAL_API_SECRET` in auth.mojo
- [ ] `SERVICE_API_KEY` gesetzt (für externe Services)

### 3. payments.mojo.frontend Setup
- [ ] `NEXT_PUBLIC_API_URL=http://localhost:3000/api/v1` (zeigt auf Backend)
- [ ] `NEXT_PUBLIC_AUTH_MOJO_URL=http://localhost:3010` (zeigt auf auth.mojo)

### 4. account.mojo Setup
- [ ] `AUTH_API_URL=http://localhost:3010/api/v1`
- [ ] `AUTH_INTERNAL_SECRET` **identisch** mit `INTERNAL_API_SECRET` in auth.mojo
- [ ] `PAYMENTS_API_KEY` **identisch** mit `SERVICE_API_KEY` in payments.mojo

---

## 🐛 Häufige Fehler

### Fehler: 401 Unauthorized beim Login

**Ursache:** `AUTH_INTERNAL_SECRET` in payments.mojo stimmt nicht mit `INTERNAL_API_SECRET` in auth.mojo überein.

**Lösung:**
1. Prüfe `INTERNAL_API_SECRET` in auth.mojo `.env`
2. Setze `AUTH_INTERNAL_SECRET` in payments.mojo `.env` auf den **gleichen Wert**
3. Starte beide Services neu

### Fehler: Redirect zu falschem Port (z.B. 3011 statt 3010)

**Ursache:** `NEXT_PUBLIC_AUTH_MOJO_URL` ist falsch gesetzt oder auth.mojo leitet intern weiter.

**Lösung:**
1. Prüfe `NEXT_PUBLIC_AUTH_MOJO_URL` in Frontend `.env.local`
2. Sollte `http://localhost:3010` sein (nicht 3011)
3. Prüfe `AUTH_FRONTEND_URL` in auth.mojo (falls gesetzt)

### Fehler: Service-to-Service Calls schlagen fehl

**Ursache:** API Keys stimmen nicht überein.

**Lösung:**
1. Prüfe `SERVICE_API_KEY` in payments.mojo
2. Prüfe `PAYMENTS_API_KEY` in account.mojo
3. Beide müssen **identisch** sein

---

## 📝 Best Practices

1. **Einheitliche Secrets:** Verwende das gleiche Secret für alle Services, die auth.mojo verwenden
2. **Klare Namen:** Verwende `AUTH_INTERNAL_SECRET` für alle Services (außer auth.mojo selbst)
3. **Dokumentation:** Dokumentiere alle Secrets in einem Passwort-Manager
4. **Development vs Production:** Verwende unterschiedliche Secrets für Dev und Prod
5. **Keine Hardcoded Werte:** Niemals Secrets im Code hardcoden

---

## 🔄 Migration von alten Konfigurationen

Wenn du von einer alten Konfiguration migrierst:

1. **Alte Variable:** `JWT_SECRET` in payments.mojo
   - **Neue Variable:** Nicht mehr nötig (auth.mojo validiert Tokens)
   - **Aktion:** Kann entfernt werden

2. **Alte Variable:** `CLERK_SECRET_KEY` in payments.mojo
   - **Neue Variable:** Nicht mehr nötig (auth.mojo verwaltet Clerk)
   - **Aktion:** Kann entfernt werden

3. **Neue Variable:** `AUTH_INTERNAL_SECRET` in payments.mojo
   - **Wert:** Muss mit `INTERNAL_API_SECRET` in auth.mojo übereinstimmen
   - **Aktion:** Setzen!

---

## 📚 Weitere Ressourcen

- [payments.mojo README](../payments.mojo/README.md) - Backend API Dokumentation
- [payments.mojo.frontend README](./README.md) - Frontend Dashboard Dokumentation
- [payments.mojo SETUP](../payments.mojo/SETUP.md) - Setup-Anleitung für Backend
- [auth.mojo README](../../auth.mojo/README.md) - Authentication Service Dokumentation

---

**Letzte Aktualisierung:** 2026-01-08
**Version:** 1.1.0

