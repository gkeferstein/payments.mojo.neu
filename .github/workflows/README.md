# GitHub Actions Workflows - payments.mojo

## Übersicht

Dieses Verzeichnis enthält die CI/CD Workflows für payments.mojo.

## Workflow-Struktur

### 1. `ci-pr.yml` - Pull Request CI
**Zweck:** Schnelle Tests bei Pull Requests  
**Trigger:** Pull Requests zu `main`, Push zu allen Branches außer `main`  
**Jobs:**
- Code Quality (Linting, Type Checking)
- Unit Tests
- Build Check

**Dauer:** < 10 Minuten  
**Deployment:** ❌ Kein Deployment

---

### 2. `ci-main.yml` - Main Branch CI
**Zweck:** Vollständige Test-Suite bei Push zu `main`  
**Trigger:** Push zu `main` branch  
**Jobs:**
- Code Quality (strict)
- Alle Tests mit Coverage
- Build & Push Docker Image zu GHCR

**Dauer:** 15-30 Minuten  
**Deployment:** ❌ Kein Deployment (triggert ci-staging.yml)

---

### 3. `ci-staging.yml` - Staging Deployment
**Zweck:** Automatisches Deployment zu Staging nach erfolgreichem ci-main  
**Trigger:** Nach erfolgreichem `ci-main.yml` (workflow_run)  
**Jobs:**
- Gate (Verify CI Main Success)
- Deploy to Staging (SSH, Docker)
- Health Checks

**Dauer:** 10-20 Minuten  
**Deployment:** ✅ **Staging** (`payments.staging.mojo-institut.de`)  
**Image:** `ghcr.io/gkeferstein/payments.mojo-api:main-{sha}`

---

### 4. `production.yml` - Production Deployment
**Zweck:** Production Deployment bei Release-Tags  
**Trigger:** 
- Tags `v*.*.*` (z.B. `v1.0.0`)
- Manuell via `workflow_dispatch`

**Jobs:**
- Gate (Verify Staging Images)
- Pre-Production Tests
- Deploy to Production (Blue/Green)
- Health Check
- Create GitHub Release

**Dauer:** 15-30 Minuten  
**Deployment:** ✅ **Production** (`payments.mojo-institut.de`)  
**Image:** `ghcr.io/gkeferstein/payments.mojo-api:main-latest`  

**⚠️ WICHTIG:** 
- Nur bei Tags, nicht bei Push zu main!
- Kein erneuter Push zu main bei Release Tag!

---

## Pipeline Flow

```
┌─────────────────────────────────────────────┐
│  Pull Request → main                        │
└───────────────────┬─────────────────────────┘
                    │
                    ▼
            ┌───────────────┐
            │   ci-pr.yml   │
            │  (Tests only) │
            └───────────────┘
                    │
                    ▼
            ┌─────────────────────────┐
            │  Merge PR → main        │
            └──────────┬──────────────┘
                       │
                       ▼
            ┌─────────────────────────┐
            │   ci-main.yml           │
            │  (Tests + Build + Push) │
            └──────────┬──────────────┘
                       │
                       ▼ (workflow_run)
            ┌─────────────────────────┐
            │   ci-staging.yml        │
            │  (Deploy to Staging)    │
            └─────────────────────────┘

┌─────────────────────────────────────────────┐
│  Create Tag v1.0.0                          │
└───────────────────┬─────────────────────────┘
                    │
                    ▼
            ┌─────────────────────────┐
            │  production.yml         │
            │  (Deploy to Production) │
            └─────────────────────────┘
```

---

## Required Secrets

### Token-Übersicht

| Token | Quelle | Muss gesetzt werden? | Verwendung |
|-------|--------|---------------------|------------|
| `GHCR_TOKEN` | GitHub PAT | ✅ Ja | GHCR Docker Push/Pull (manuell gesetzt) |
| `GH_PACKAGES_TOKEN` | GitHub PAT | ✅ Ja | npm-Pakete von GitHub Packages (@gkeferstein/*) |

> **Wichtig:** 
> - `GHCR_TOKEN` ist ein **GitHub Personal Access Token (PAT)** mit `write:packages` Berechtigung für GHCR
> - `GH_PACKAGES_TOKEN` ist ein **GitHub Personal Access Token (PAT)** mit `read:packages` Berechtigung - NICHT ein npm Token von npmjs.com!

### Pflicht (muss gesetzt werden):

**Für Build (GitHub Packages & GHCR):**
- `GH_PACKAGES_TOKEN` - GitHub PAT mit `read:packages` Berechtigung (für @gkeferstein npm-Pakete)
- `GHCR_TOKEN` - GitHub PAT mit `write:packages` Berechtigung (für GHCR Docker Push)

**Für Staging:**
- `STAGING_SERVER` - IP/Hostname des Staging-Servers
- `STAGING_SSH_KEY` - SSH Private Key für Staging

**Für Production:**
- `PRODUCTION_SERVER` - IP/Hostname des Production-Servers
- `PRODUCTION_SSH_KEY` - SSH Private Key für Production

### Staging-spezifische Secrets:

- `STAGING_DB_PASSWORD` - Datenbank-Passwort für Staging
- `STAGING_ENCRYPTION_KEY` - Encryption Key für sensible Daten (min. 32 Zeichen)
- `STAGING_STRIPE_SECRET_KEY` - Stripe Test/Sandbox Key (`sk_test_xxx`)
- `STAGING_STRIPE_WEBHOOK_SECRET` - Stripe Webhook Secret für Staging (`whsec_xxx`)
- `STAGING_AUTH_INTERNAL_SECRET` - Internal Secret für auth.mojo Service-Kommunikation
- `STAGING_CLERK_SECRET_KEY` - Clerk Secret Key für JWT-Validierung
- `STAGING_RESEND_API_KEY` - Resend API Key (optional)
- `STAGING_SENTRY_DSN` - Sentry DSN für Staging (optional)

### Production-spezifische Secrets:

- `PRODUCTION_DB_PASSWORD` - Datenbank-Passwort für Production
- `PRODUCTION_ENCRYPTION_KEY` - Encryption Key für sensible Daten (min. 32 Zeichen)
- `PRODUCTION_STRIPE_SECRET_KEY` - Stripe Live Key (`sk_live_xxx`) **KRITISCH!**
- `PRODUCTION_STRIPE_WEBHOOK_SECRET` - Stripe Webhook Secret für Production
- `PRODUCTION_AUTH_INTERNAL_SECRET` - Internal Secret für auth.mojo Service-Kommunikation
- `PRODUCTION_CLERK_SECRET_KEY` - Clerk Secret Key für JWT-Validierung
- `PRODUCTION_WEBHOOK_SECRET_AUTH` - Webhook Secret für auth.mojo
- `PRODUCTION_WEBHOOK_SECRET_CAMPUS` - Webhook Secret für campus.mojo
- `PRODUCTION_RESEND_API_KEY` - Resend API Key (optional)
- `PRODUCTION_SENTRY_DSN` - Sentry DSN für Production (optional)

### NICHT benötigte Secrets (Code-Analyse bestätigt):

❌ `API_KEY_SECRET` - Tenant API-Keys werden mit SHA256-Hash gespeichert (kein Secret nötig)
❌ `JWT_SECRET` - Clerk übernimmt JWT-Validierung via `CLERK_SECRET_KEY`

---

## Environments

**GitHub Environments (Settings → Environments):**

1. **staging**
   - URL: `https://payments.staging.mojo-institut.de`
   - Protection: Optional (Basic Auth möglich)

2. **production**
   - URL: `https://payments.mojo-institut.de`
   - Protection: **Empfohlen** - Require approvals

---

## Deployment-Prozess

### Staging (automatisch bei Push zu main)

```bash
git push origin main
# → ci-main.yml läuft (Tests/Build)
# → ci-staging.yml läuft automatisch (Deployment)
# → Staging: https://payments.staging.mojo-institut.de
```

### Production (manuell via Tag)

```bash
# 1. Tag erstellen
git tag v1.0.0
git push origin v1.0.0

# 2. production.yml läuft automatisch:
#    - Verify Staging Images
#    - Pre-Production Tests
#    - Deploy to Production (Blue/Green)
#    - Health Check
#    - Create GitHub Release
```

### Production (manuell via workflow_dispatch)

1. GitHub Actions → `production.yml` → "Run workflow"
2. Version angeben (z.B. `v1.0.0`)
3. Deployment startet

---

## Wichtige Regeln

1. **Kein Production Deploy bei Push zu main**
   - Push zu main → nur Staging

2. **Kein erneuter Push bei Release Tag**
   - Release Tag → nur production.yml wird getriggert
   - ci-main.yml und ci-staging.yml werden NICHT getriggert

3. **Environment-spezifische Keys**
   - Staging nutzt Test/Sandbox Keys (Stripe Test Mode)
   - Production nutzt Live Keys (Stripe Live Mode)

4. **Build Once, Deploy Many**
   - Images werden in Staging gebaut und getestet
   - Production nutzt exakt dieselben Images

---

## Rollback

Bei Fehlern wird automatisch ein Rollback durchgeführt:
- Blue/Green Deployment: Der alte Container bleibt gestoppt, aber verfügbar
- Automatischer Rollback bei Health Check Failure
- Manueller Rollback: Alten Container starten, neuen stoppen

```bash
# Manueller Rollback auf Production Server
docker stop payments-backend-blue
docker start payments-backend-green
# oder umgekehrt
```

---

## Status

✅ Alle Workflows sind implementiert  
✅ Pipeline-Struktur analog zu auth.mojo  
✅ Saubere Environment-Trennung
