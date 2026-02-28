# CI/CD Secrets Setup für neue Repositories

## payments.mojo

### Erforderliche Secrets:

```bash
# GitHub Container Registry
GHCR_TOKEN=<github-personal-access-token>

# Staging Deployment
STAGING_SERVER=<staging-server-ip>
STAGING_SSH_KEY=<ssh-private-key>

# Production Deployment
PRODUCTION_SERVER=<production-server-ip>
PRODUCTION_SSH_KEY=<ssh-private-key>

# Application Secrets (werden auf Server gesetzt, nicht in GitHub)
# Siehe .env.example
```

### Secrets setzen:

1. Gehe zu: https://github.com/gkeferstein/payments.mojo/settings/secrets/actions
2. Klicke "New repository secret"
3. Füge alle oben genannten Secrets hinzu

---

## payments.mojo.frontend

### Erforderliche Secrets:

```bash
# GitHub Container Registry
GHCR_TOKEN=<github-personal-access-token>

# Staging Deployment
STAGING_SERVER=<staging-server-ip>
STAGING_SSH_KEY=<ssh-private-key>

# Production Deployment
PRODUCTION_SERVER=<production-server-ip>
PRODUCTION_SSH_KEY=<ssh-private-key>
```

**Wichtig:** Das Frontend verwendet **KEIN Clerk** mehr! Die Authentifizierung erfolgt über `auth.mojo` mit JWT-Tokens.

### Secrets setzen:

1. Gehe zu: https://github.com/gkeferstein/payments.mojo.frontend/settings/secrets/actions
2. Klicke "New repository secret"
3. Füge alle oben genannten Secrets hinzu

---

## help.mojo

### Erforderliche Secrets:

```bash
# GitHub Container Registry
GHCR_TOKEN=<github-personal-access-token>

# OpenAI (optional - für AI-Features)
OPENAI_API_KEY=sk-...

# Service-to-Service Communication
SERVICE_API_KEY=<shared-service-key>

# Staging Deployment
STAGING_SERVER=<staging-server-ip>
STAGING_SSH_KEY=<ssh-private-key>

# Production Deployment
PRODUCTION_SERVER=<production-server-ip>
PRODUCTION_SSH_KEY=<ssh-private-key>

# Payments API URL (optional, Default: https://payments.mojo-institut.de/api/v1)
PAYMENTS_API_URL=https://payments.mojo-institut.de/api/v1
```

### Secrets setzen:

1. Gehe zu: https://github.com/gkeferstein/help.mojo/settings/secrets/actions
2. Klicke "New repository secret"
3. Füge alle oben genannten Secrets hinzu

---

## Automatisches Setup (via GitHub CLI)

Falls `gh` CLI installiert ist:

```bash
# Backend Secrets
gh secret set GHCR_TOKEN --repo gkeferstein/payments.mojo --body "$GHCR_TOKEN"
gh secret set STAGING_SERVER --repo gkeferstein/payments.mojo --body "$STAGING_SERVER"
gh secret set STAGING_SSH_KEY --repo gkeferstein/payments.mojo --body "$STAGING_SSH_KEY"

# Frontend Secrets
gh secret set GHCR_TOKEN --repo gkeferstein/payments.mojo.frontend --body "$GHCR_TOKEN"
gh secret set STAGING_SERVER --repo gkeferstein/payments.mojo.frontend --body "$STAGING_SERVER"
gh secret set STAGING_SSH_KEY --repo gkeferstein/payments.mojo.frontend --body "$STAGING_SSH_KEY"
gh secret set PRODUCTION_SERVER --repo gkeferstein/payments.mojo.frontend --body "$PRODUCTION_SERVER"
gh secret set PRODUCTION_SSH_KEY --repo gkeferstein/payments.mojo.frontend --body "$PRODUCTION_SSH_KEY"

# Help Secrets
gh secret set GHCR_TOKEN --repo gkeferstein/help.mojo --body "$GHCR_TOKEN"
gh secret set OPENAI_API_KEY --repo gkeferstein/help.mojo --body "$OPENAI_API_KEY"
gh secret set SERVICE_API_KEY --repo gkeferstein/help.mojo --body "$SERVICE_API_KEY"
gh secret set STAGING_SERVER --repo gkeferstein/help.mojo --body "$STAGING_SERVER"
gh secret set STAGING_SSH_KEY --repo gkeferstein/help.mojo --body "$STAGING_SSH_KEY"
gh secret set PRODUCTION_SERVER --repo gkeferstein/help.mojo --body "$PRODUCTION_SERVER"
gh secret set PRODUCTION_SSH_KEY --repo gkeferstein/help.mojo --body "$PRODUCTION_SSH_KEY"
gh secret set PAYMENTS_API_URL --repo gkeferstein/help.mojo --body "https://payments.mojo-institut.de/api/v1"
```

---

## Verifikation

Nach dem Setzen der Secrets:

1. **Backend:** Push zu `main` → Staging Deployment sollte starten
2. **Frontend:** Push zu `main` → Staging Deployment sollte starten
3. **Help:** Push zu `main` → Docker Image sollte gebaut werden

---

## Wichtige Hinweise

- **GHCR_TOKEN:** Muss `read:packages` und `write:packages` Berechtigung haben
- **SSH Keys:** Müssen ohne Passphrase sein (für CI/CD)
- **SERVICE_API_KEY:** Muss in allen Services identisch sein (Backend + Help)

