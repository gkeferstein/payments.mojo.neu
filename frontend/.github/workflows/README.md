# GitHub Actions Workflows - payments.mojo.frontend

## Übersicht

Dieses Verzeichnis enthält die CI/CD Workflows für payments.mojo.frontend.

## Workflow-Struktur

### 1. `ci-main.yml` - Main Branch CI
**Zweck:** Vollständige Test-Suite bei Push zu `main`  
**Trigger:** Push zu `main` branch  
**Jobs:**
- Code Quality (Linting, Type Checking)
- Tests
- Build & Push Docker Image zu GHCR

**Dauer:** 10-20 Minuten  
**Deployment:** ❌ Kein Deployment (triggert ci-staging.yml)

---

### 2. `ci-staging.yml` - Staging Deployment
**Zweck:** Automatisches Deployment zu Staging nach erfolgreichem ci-main  
**Trigger:** Nach erfolgreichem `ci-main.yml` (workflow_run)  
**Jobs:**
- Gate (Verify CI Main Success)
- Deploy to Staging (SSH, Docker)
- Health Checks

**Dauer:** 10-15 Minuten  
**Deployment:** ✅ **Staging** (`payments.staging.mojo-institut.de`)  
**Image:** `ghcr.io/gkeferstein/payments.mojo-frontend:main-{sha}`

---

### 3. `production.yml` - Production Deployment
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

**Dauer:** 10-20 Minuten  
**Deployment:** ✅ **Production** (`payments.mojo-institut.de`)  
**Image:** `ghcr.io/gkeferstein/payments.mojo-frontend:main-latest`

---

## Pipeline Flow

```
┌─────────────────────────────────────────────┐
│  Push zu main                               │
└───────────────────┬─────────────────────────┘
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

### Pflicht:

- `GH_PACKAGES_TOKEN` - GitHub PAT mit `read:packages` (für @gkeferstein npm-Pakete)
- `GHCR_TOKEN` - GitHub PAT mit `write:packages` (für Docker Image Push/Pull zu GHCR)

**Für Staging:**
- `STAGING_SERVER` - IP/Hostname des Staging-Servers
- `STAGING_SSH_KEY` - SSH Private Key für Staging

**Für Production:**
- `PRODUCTION_SERVER` - IP/Hostname des Production-Servers
- `PRODUCTION_SSH_KEY` - SSH Private Key für Production

### Token-Übersicht

| Token | Zweck | Scope | Verwendung |
|-------|-------|-------|------------|
| `GH_PACKAGES_TOKEN` | GitHub Packages (npm) | `read:packages` | npm install für @gkeferstein Pakete |
| `GHCR_TOKEN` | GitHub Container Registry | `write:packages` | Docker Image Push/Pull zu GHCR |

---

## Environments

1. **staging**
   - URL: `https://payments.staging.mojo-institut.de`

2. **production**
   - URL: `https://payments.mojo-institut.de`
   - Protection: **Empfohlen** - Require approvals

---

## Deployment-Prozess

### Staging (automatisch bei Push zu main)

```bash
git push origin main
# → ci-main.yml läuft
# → ci-staging.yml läuft automatisch
```

### Production (manuell via Tag)

```bash
git tag v1.0.0
git push origin v1.0.0
# → production.yml läuft automatisch
```

---

## Wichtige Regeln

1. **Kein Production Deploy bei Push zu main**
2. **Kein erneuter Push bei Release Tag**
3. **Build Once, Deploy Many** - Images werden in Staging gebaut

---

## Status

✅ Alle Workflows sind implementiert  
✅ Pipeline-Struktur analog zu auth.mojo
