# Clerk Production Fix - Frontend Image neu bauen

## Problem

Das Frontend-Image wurde mit dem Staging Clerk-Key gebaut, aber Production benötigt einen anderen Key. Da `NEXT_PUBLIC_*` Variablen zur Build-Zeit eingebettet werden, muss das Image neu gebaut werden.

## Lösung

### Option 1: Manuelles Rebuild auf Production-Server

```bash
# Auf Production-Server
cd /root/projects/payments.mojo

# .env prüfen - NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY muss gesetzt sein
grep NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY .env

# Frontend-Image mit Production-Key neu bauen
docker build \
  --build-arg NPM_TOKEN="${GHCR_TOKEN}" \
  --build-arg NEXT_PUBLIC_API_URL="https://payments.mojo-institut.de/api" \
  --build-arg NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="${NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY}" \
  -t ghcr.io/gkeferstein/payments.mojo-admin:production-fix \
  -f order-hub-admin/Dockerfile \
  ./order-hub-admin

# Image pushen
docker push ghcr.io/gkeferstein/payments.mojo-admin:production-fix

# In docker-compose.production.yml Image-Tag ändern
# frontend:
#   image: ghcr.io/gkeferstein/payments.mojo-admin:production-fix

# Container neu starten
docker compose -f docker-compose.yml -f docker-compose.production.yml up -d frontend
```

### Option 2: GitHub Actions Workflow für Production-Build

Erstelle einen neuen Workflow, der das Frontend-Image speziell für Production baut:

```yaml
# .github/workflows/ci-production-build.yml
name: Build Production Frontend

on:
  workflow_dispatch:
    inputs:
      clerk_key:
        description: 'Production Clerk Publishable Key'
        required: true
        type: string

jobs:
  build-frontend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: docker/setup-buildx-action@v3
      - uses: docker/login-action@v3
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GHCR_TOKEN }}
      
      - name: Build Frontend with Production Key
        uses: docker/build-push-action@v5
        with:
          context: ./order-hub-admin
          file: ./order-hub-admin/Dockerfile
          push: true
          tags: ghcr.io/gkeferstein/payments.mojo-admin:production
          build-args: |
            NPM_TOKEN=${{ secrets.GHCR_TOKEN }}
            NEXT_PUBLIC_API_URL=https://payments.mojo-institut.de/api
            NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=${{ github.event.inputs.clerk_key }}
```

### Option 3: Production-Key in Staging-Pipeline verwenden

Wenn Staging und Production den gleichen Clerk-Key verwenden können, kann die Staging-Pipeline mit dem Production-Key gebaut werden.

## Prüfung

Nach dem Rebuild:

1. Browser-Cache leeren (Hard Refresh: Cmd+Shift+R / Ctrl+Shift+R)
2. Prüfen ob Clerk lädt: Browser DevTools → Network → Suche nach `clerk` Requests
3. Prüfen ob `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` im gebauten Bundle ist:
   ```bash
   docker exec payments-frontend-prod cat .next/static/chunks/*.js | grep -o "pk_[^\"]*" | head -1
   ```

## Wichtig

- `NEXT_PUBLIC_*` Variablen müssen zur **Build-Zeit** gesetzt sein
- Laufzeit-Umgebungsvariablen funktionieren **nicht** für `NEXT_PUBLIC_*`
- Nach jedem Key-Wechsel muss das Image neu gebaut werden

