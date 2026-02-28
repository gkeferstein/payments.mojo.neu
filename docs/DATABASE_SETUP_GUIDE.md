# Datenbank Setup Guide - payments.mojo

**Konsistente Docker-basierte Entwicklung für alle Umgebungen**

## 🎯 Überblick

**Empfehlung:** Docker für Datenbank in **allen** Umgebungen (Lokal, Staging, Production)

**Warum?**
- ✅ Konsistenz über alle Umgebungen
- ✅ Einfach zu resetten
- ✅ Gleiche PostgreSQL-Version wie Production
- ✅ Keine System-Abhängigkeiten
- ✅ Reduziert "works on my machine" Probleme

## 📋 Setup-Optionen

### Option A: Docker für Datenbank + Lokales Backend (Empfohlen ✅)

**Ideal für:** Lokale Entwicklung mit Hot Reload

```bash
# 1. Datenbank starten (Docker)
docker compose -f docker-compose.local-db.yml up -d

# 2. Prüfen ob DB läuft
docker ps | grep payments-db-local
docker exec payments-db-local pg_isready -U order_hub_user

# 3. Backend lokal starten (Hot Reload)
cd payments.mojo
pnpm install
cp env.example .env
# .env anpassen: DB_HOST=localhost, DB_PORT=5432

# 4. Datenbank migrieren
pnpm run migrate

# 5. Backend starten
pnpm run dev
```

**Konfiguration (.env):**
```bash
DB_HOST=localhost          # Docker-Container auf localhost
DB_PORT=5432              # Port-Mapping von Docker
DB_NAME=order_hub
DB_USER=order_hub_user
DB_PASSWORD=local_dev_password_123
```

**Vorteile:**
- ✅ Konsistent mit Staging/Production
- ✅ Hot Reload für schnelle Entwicklung
- ✅ Einfach zu resetten: `docker compose -f docker-compose.local-db.yml down -v`

### Option B: Vollständiges Docker-Setup

**Ideal für:** Production-ähnliche lokale Umgebung

```bash
docker compose -f docker-compose.yml -f docker-compose.local.yml up -d
```

**Konfiguration (Backend-Container):**
```bash
DB_HOST=postgres          # Docker Service-Name
DB_PORT=5432              # Interner Port
DB_NAME=order_hub
DB_USER=order_hub_user
```

**Verfügbare URLs:**
- API: http://api.localhost/api
- Health: http://api.localhost/health
- Traefik Dashboard: http://localhost:8080/dashboard/

### Option C: Lokale PostgreSQL (Nicht empfohlen ⚠️)

**Nur wenn Docker nicht möglich:**

```bash
# PostgreSQL installieren
brew install postgresql@14
brew services start postgresql@14

# Datenbank erstellen
createdb order_hub
createuser order_hub_user
```

**Konfiguration (.env):**
```bash
DB_HOST=localhost
DB_PORT=5432
DB_NAME=order_hub
DB_USER=order_hub_user
DB_PASSWORD=local_dev_password_123
```

**⚠️ Nicht empfohlen:** Unterschiedlich zu Staging/Production

## 🔄 Umgebungs-Vergleich

| Umgebung | Datenbank | Backend | DB_HOST | DB_PORT |
|----------|-----------|---------|---------|---------|
| **Lokal (Option A)** | ✅ Docker | ✅ Lokal | `localhost` | `5432` |
| **Lokal (Option B)** | ✅ Docker | ✅ Docker | `postgres` | `5432` |
| **Staging** | ✅ Docker | ✅ Docker | `postgres` | `5432` |
| **Production** | ✅ Docker | ✅ Docker | `postgres` | `5432` |

**✅ Konsistenz:** Alle Umgebungen verwenden Docker für die Datenbank!

## 🛠️ Nützliche Befehle

### Datenbank-Container verwalten

```bash
# Container starten
docker compose -f docker-compose.local-db.yml up -d

# Container stoppen
docker compose -f docker-compose.local-db.yml stop

# Container entfernen (inkl. Daten!)
docker compose -f docker-compose.local-db.yml down -v

# Logs ansehen
docker compose -f docker-compose.local-db.yml logs -f

# Status prüfen
docker compose -f docker-compose.local-db.yml ps
```

### Datenbank direkt verbinden

```bash
# Mit Docker
docker exec -it payments-db-local psql -U order_hub_user -d order_hub

# Mit psql (von Host)
psql -h localhost -p 5432 -U order_hub_user -d order_hub
```

### Datenbank zurücksetzen

```bash
# Container + Daten entfernen (Vorsicht: Löscht alle Daten!)
docker compose -f docker-compose.local-db.yml down -v

# Neu starten
docker compose -f docker-compose.local-db.yml up -d

# Migrationen neu ausführen
pnpm run migrate
```

### Datenbank-Backup

```bash
# Backup erstellen
docker exec payments-db-local pg_dump -U order_hub_user order_hub > backup.sql

# Backup wiederherstellen
cat backup.sql | docker exec -i payments-db-local psql -U order_hub_user -d order_hub
```

## 🔍 Troubleshooting

### Port 5432 bereits belegt

**Problem:** Lokale PostgreSQL läuft bereits auf Port 5432

**Lösung 1: Lokale PostgreSQL stoppen**
```bash
brew services stop postgresql@14
```

**Lösung 2: Docker auf anderen Port ändern**
```bash
# In docker-compose.local-db.yml:
ports:
  - "5433:5432"  # Host-Port 5433 → Container-Port 5432

# In .env:
DB_PORT=5433
```

### Container startet nicht

```bash
# Logs prüfen
docker logs payments-db-local

# Volume-Problem? Container mit Volume löschen
docker compose -f docker-compose.local-db.yml down -v
docker compose -f docker-compose.local-db.yml up -d
```

### Datenbank-Verbindung fehlgeschlagen

```bash
# Prüfen ob Container läuft
docker ps | grep payments-db-local

# Prüfen ob PostgreSQL bereit ist
docker exec payments-db-local pg_isready -U order_hub_user

# Netzwerk prüfen
docker network inspect mojo-network | grep payments-db-local

# .env prüfen
cat .env | grep DB_
```

### Migrationen fehlgeschlagen

```bash
# Prüfen ob Datenbank existiert
docker exec payments-db-local psql -U order_hub_user -l | grep order_hub

# Migration-Status prüfen
docker exec payments-db-local psql -U order_hub_user -d order_hub -c "SELECT * FROM knex_migrations;"

# Migration-Problem? Datenbank zurücksetzen
docker compose -f docker-compose.local-db.yml down -v
docker compose -f docker-compose.local-db.yml up -d
pnpm run migrate
```

## 📚 Weitere Ressourcen

- [DATABASE_BEST_PRACTICES.md](./DATABASE_BEST_PRACTICES.md) - Detaillierte Best Practices
- [DOCKER_SETUP.md](./DOCKER_SETUP.md) - Docker-Konfiguration im Detail
- [SETUP.md](../SETUP.md) - Komplette Setup-Anleitung
- [README.md](../README.md) - Projekt-Übersicht

## ✅ Checkliste

- [ ] Docker installiert und läuft
- [ ] `mojo-network` existiert (`docker network ls | grep mojo-network`)
- [ ] `docker-compose.local-db.yml` vorhanden
- [ ] `.env` mit korrekten DB-Einstellungen (`DB_HOST=localhost`, `DB_PORT=5432`)
- [ ] Datenbank-Container läuft (`docker ps | grep payments-db-local`)
- [ ] PostgreSQL bereit (`docker exec payments-db-local pg_isready`)
- [ ] Migrationen ausgeführt (`pnpm run migrate`)
- [ ] Health-Check erfolgreich (`curl http://localhost:3000/health`)
