# Docker Setup Dokumentation - payments.mojo

## Übersicht

Das payments.mojo Projekt verwendet Docker Compose für das Runtime-Environment. Diese Dokumentation beschreibt die aktuelle Konfiguration und wie sie verwendet wird.

## Container-Architektur

### Aktuelle Container (2 aktiv)

1. **payments-db** (postgres:15-alpine)
   - PostgreSQL Datenbank
   - Container-Name: `payments-db`
   - Volume: `payments-db`
   - Network: `payments-network`
   - Ressourcen: 1 CPU / 512MB RAM

2. **payments-backend** (paymentsmojo-backend)
   - Container-Name: `payments-backend`
   - Node.js Backend API
   - Network: `mojo-payments-network`
   - Ressourcen: 2 CPU / 1GB RAM
   - Port: 3000 (intern)

## Docker-Compose-Dateien

### Vereinfachte Struktur (2024)

**Alle Docker-Compose-Dateien wurden konsolidiert und vereinfacht!**

- **docker-compose.yml** - Basis-Konfiguration
  - Gemeinsame Services für alle Umgebungen (postgres, backend, frontend, landing)
  - Keine umgebungsspezifischen Konfigurationen
  - Wird immer mit einer Override-Datei kombiniert verwendet

- **docker-compose.local-db.yml** - Nur Datenbank für lokale Entwicklung (Empfohlen ✅)
  - PostgreSQL in Docker (konsistent mit Staging/Production)
  - Port 5432:5432 (oder 5433 wenn Port belegt)
  - Network: `mojo-network` (external)
  - Backend läuft lokal mit Hot Reload
  - **Siehe:** [DATABASE_BEST_PRACTICES.md](./DATABASE_BEST_PRACTICES.md)

- **docker-compose.local.yml** - Vollständiges Docker-Setup (Mit Traefik)
  - Komplett isoliertes Setup für lokale Entwickler
  - Eigener Traefik-Container (Port 80, 8080)
  - Lokales Netzwerk: `mojo-local-network` oder `payments-network`
  - Lokale Domains: `localhost`, `api.localhost`
  - Ports exposed für lokale Entwicklung (3000, 5432)
  - **Siehe:** [/root/projects/platform.mojo/docs/LOCAL_DEVELOPMENT.md](../../platform.mojo/docs/LOCAL_DEVELOPMENT.md)

- **docker-compose.staging.yml** - Staging Environment Override
  - Domain: `payments.staging.mojo-institut.de`
  - Basic Auth aktiviert (staging-basicauth Middleware)
  - Production Images aus GHCR
  - Network: `mojo-network` (external)

- **docker-compose.production.yml** - Production Environment Override
  - Domain: `payments.mojo-institut.de`
  - Basic Auth deaktiviert (nur Clerk auf App-Level)
  - Production Images aus GHCR
  - Network: `mojo-network` (external)

- **docker-compose.sandbox.yml** - Sandbox/Test Overrides
  - Environment-Variablen für Sandbox-Modus
  - Kann mit jeder anderen Override-Datei kombiniert werden


## Network-Konfiguration

### Production/Staging

Alle Production/Staging Services verwenden das externe Network:

```yaml
networks:
  mojo-network:
    name: mojo-network
    external: true
```

**WICHTIG:** Traefik läuft serverseitig und routet über das `mojo-network`. Services werden über Docker Labels erkannt.

### Lokale Entwicklung

Lokale Entwicklung verwendet ein isoliertes Netzwerk:

```yaml
networks:
  mojo-local-network:
    name: mojo-local-network
    driver: bridge
```

**WICHTIG:** Das lokale Netzwerk ist komplett isoliert und hat keine Verbindung zu Staging/Prod.

## Volume-Konfiguration

```yaml
volumes:
  payments-db:
    name: payments-db
    driver: local
```

Die Datenbank-Persistenz erfolgt über named volumes, nicht über bind mounts.

## Namenskonventionen

### Container-Namen

| Umgebung | Backend | Frontend | Database | Landing |
|----------|---------|----------|----------|---------|
| **Lokal** | `payments-backend-local` | `payments-frontend-local` | `payments-db-local` | `payments-landing-local` |
| **Staging** | `payments-backend-staging` | `payments-frontend-staging` | `payments-db-staging` | `payments-landing-staging` |
| **Production** | `payments-backend-prod` | `payments-frontend-prod` | `payments-db-prod` | `payments-landing-prod` |

### Networks
- **Production/Staging:** `mojo-network` (external) - Server-seitiges Netzwerk
- **Lokal:** `mojo-local-network` (bridge) - Isoliertes lokales Netzwerk

### Volumes
- **Lokal:** `payments-db-local` - PostgreSQL Daten (lokal)
- **Staging:** `payments-db-staging` - PostgreSQL Daten (Staging)
- **Production:** `payments-db-prod` - PostgreSQL Daten (Production)

## Ressourcen-Limits

Alle Container haben definierte Ressourcen-Limits:

| Container | CPU Limit | Memory Limit | CPU Reservation | Memory Reservation |
|-----------|-----------|--------------|-----------------|-------------------|
| postgres  | 1.0       | 512M         | 0.5             | 256M              |
| backend   | 2.0       | 1G           | 0.5             | 512M              |

## Health-Checks

Alle Services haben Health-Checks konfiguriert:

- **postgres:** `pg_isready` Check (10s Interval)
- **backend:** HTTP Health-Check auf `/health` (30s Interval)

## Verwendung

### Verwendung

**WICHTIG:** Die Basis-Datei (`docker-compose.yml`) wird immer mit einer Override-Datei kombiniert:

#### Lokale Entwicklung

**Option A: Docker für Datenbank + Lokales Backend (Empfohlen ✅)**

**Warum diese Option?**
- ✅ Konsistent mit Staging/Production (Docker für DB)
- ✅ Hot Reload für schnelle Entwicklung (lokales Backend)
- ✅ Einfach zu resetten (`docker compose -f docker-compose.local-db.yml down -v`)
- ✅ Gleiche PostgreSQL-Version wie Production

```bash
# 1. Datenbank starten (Docker)
docker compose -f docker-compose.local-db.yml up -d

# 2. Backend lokal starten (Hot Reload)
cd payments.mojo
pnpm install
pnpm run migrate
pnpm run dev
```

**Verfügbare URLs:**
- API: http://localhost:3000/api
- Health: http://localhost:3000/health

**Detaillierte Anleitung:** Siehe [DATABASE_BEST_PRACTICES.md](./DATABASE_BEST_PRACTICES.md)

**Option B: Vollständiges Docker-Setup (Mit Traefik)**

**Für lokale Entwickler** - Keine Portkonflikte, saubere URLs:

```bash
docker compose -f docker-compose.yml -f docker-compose.local.yml up -d
```

**Verfügbare URLs:**
- Frontend: http://localhost
- API: http://api.localhost/api
- Health: http://api.localhost/health
- Traefik Dashboard: http://localhost:8080/dashboard/

**Detaillierte Anleitung:** Siehe [/root/projects/platform.mojo/docs/LOCAL_DEVELOPMENT.md](../../platform.mojo/docs/LOCAL_DEVELOPMENT.md)

#### Staging

```bash
docker compose -f docker-compose.yml -f docker-compose.staging.yml up -d
```

#### Production

```bash
docker compose -f docker-compose.yml -f docker-compose.production.yml up -d
```

#### Sandbox/Test

```bash
# Sandbox mit lokaler Entwicklung
docker compose -f docker-compose.yml -f docker-compose.local.yml -f docker-compose.sandbox.yml up -d

# Sandbox mit Staging
docker compose -f docker-compose.yml -f docker-compose.staging.yml -f docker-compose.sandbox.yml up -d
```

### Migrationen ausführen

**Option A: Lokales Backend (Empfohlen)**
```bash
cd payments.mojo
pnpm run migrate
```

**Option B: Backend in Docker**
```bash
docker compose -f docker-compose.yml -f docker-compose.local.yml exec backend pnpm run migrate
```

### Logs anzeigen

```bash
# Alle Services
docker-compose logs -f

# Einzelner Service
docker-compose logs -f backend
docker-compose logs -f postgres
```

### Container-Status prüfen

```bash
docker-compose ps
```

### Container stoppen

```bash
# Lokale Entwicklung
docker compose -f docker-compose.yml -f docker-compose.local.yml down

# Production
docker compose -f docker-compose.yml -f docker-compose.production.yml down

# Container mit Volumes löschen (ACHTUNG: löscht Daten!)
docker compose -f docker-compose.yml -f docker-compose.local.yml down -v
```

## Bereinigungen und Verbesserungen

### Bereinigt (2024-12-19)

1. ✅ Code-Duplikationen entfernt
   - Dockerfile.dev: 4x wiederholter Code → 1x
   - order-hub/docker-compose.yml: 3x wiederholte Blöcke → 1x
   - Dockerfile: ungenutzter Code am Ende entfernt
   - Dockerfile.dev entfernt (wird nicht verwendet, docker-compose.dev.yml verwendet Images von GitHub Container Registry)

2. ✅ Namenskonventionen vereinheitlicht
   - Alle Networks: `mojo-payments-network`
   - Alle Volumes: `payments-db`

3. ✅ Network-Konfiguration konsolidiert
   - Einheitliches Network für alle Services
   - Externe Networks entfernt

4. ✅ Health-Checks verbessert
   - Timeouts angepasst

5. ✅ Ressourcen-Limits hinzugefügt
   - CPU und Memory Limits für alle Container
   - Reservations für bessere Performance

## Best Practices

1. **Verwende immer das Hauptverzeichnis-Setup** (`/root/projects/payments.mojo/`)
2. **Nicht beide Setups gleichzeitig verwenden** (Konflikte bei Container-Namen)
3. **Environment-Variablen über .env Dateien** verwenden
4. **Health-Checks regelmäßig prüfen** mit `docker-compose ps`
5. **Logs überwachen** besonders nach Updates

## Troubleshooting

### Container startet nicht

```bash
# Prüfe Logs
docker-compose logs [service-name]

# Prüfe Health-Status
docker-compose ps

# Prüfe Network
# Production/Staging
docker network inspect mojo-network

# Lokal
docker network inspect mojo-local-network
```

### Datenbank-Verbindungsprobleme

```bash
# Prüfe Datenbank-Container
docker-compose exec postgres psql -U order_hub_user -d order_hub

# Prüfe Backend-Logs
docker-compose logs backend | grep -i database
```

### Health-Check schlägt fehl

```bash
# Prüfe Health-Check direkt
docker inspect [container-name] | grep -A 20 Health

# Teste Health-Endpoint manuell
docker-compose exec backend curl http://localhost:3000/health
```




