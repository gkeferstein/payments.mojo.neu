# Datenbank-Konfiguration Analyse - payments.mojo

**Datum:** 2026-01-16  
**Status:** 🔴 Konflikte und Verwirrung identifiziert

## 🔍 Problem-Analyse

### 1. Docker vs. Lokale PostgreSQL-Instanz

**Aktueller Zustand:**
- ✅ Lokale PostgreSQL-Instanz läuft auf **Port 5432**
- ❌ Docker-Container für payments-Datenbank **läuft NICHT**
- ⚠️ Mehrere gestoppte Docker-Container vorhanden (können Verwirrung stiften)

**Container-Status:**
```
payments-db              - Exited (0) 3 days ago
paymentsmojo-postgres-1  - Exited (0) 3 days ago  
paymentsmojo-backend-1   - Exited (137) 3 days ago
payments-traefik-local   - Exited (127) 4 days ago
```

### 2. Konfigurations-Konflikte

#### Problem 1: Port-Konflikt

| Konfiguration | Wert | Datei |
|--------------|------|-------|
| **.env** | `DB_PORT=5432` | `.env` |
| **docker-compose.yml** | `${DB_PORT:-5433}:5432` | `docker-compose.yml:21` |
| **Lokale PostgreSQL** | `5432` | System |

**Konflikt:** 
- `.env` konfiguriert Port 5432 (lokale PostgreSQL)
- `docker-compose.yml` würde Port 5433 verwenden (Docker)
- Beide könnten gleichzeitig existieren, führen aber zu Verwirrung

#### Problem 2: Datenbank-Name-Konflikt

| Konfiguration | Wert | Datei |
|--------------|------|-------|
| **.env** | `DB_NAME=order_hub` | `.env` |
| **docker-compose.yml** | `${DB_NAME:-payments}` | `docker-compose.yml:14` |
| **Gestoppte Container** | `POSTGRES_DB=order_hub` | Docker inspect |

**Konflikt:**
- `.env` verwendet `order_hub` ✅
- `docker-compose.yml` Standardwert ist `payments` ❌
- Nur wenn `DB_NAME` explizit gesetzt ist, wird `order_hub` verwendet

#### Problem 3: Host-Konflikt

| Konfiguration | Wert | Datei |
|--------------|------|-------|
| **.env** | `DB_HOST=localhost` | `.env` |
| **docker-compose.yml (Backend)** | `DB_HOST: postgres` | `docker-compose.yml:50` |

**Konflikt:**
- `.env` verwendet `localhost` (für lokale Entwicklung ohne Docker)
- `docker-compose.yml` verwendet `postgres` (Docker Service-Name)
- Diese sind für verschiedene Szenarien gedacht, aber nicht klar dokumentiert

### 3. Dokumentations-Probleme

#### Problem 1: Inkonsistente Namen

**DOCKER_SETUP.md** erwähnt:
- Container: `order-hub-db`, `order-hub-backend` (Zeile 11, 17)

**docker-compose.yml** verwendet:
- Container: `payments-db`, `payments-backend` (Zeile 12, 45)

**Tatsächliche Container (gestoppt):**
- `payments-db`, `paymentsmojo-postgres-1`, `paymentsmojo-backend-1`

**⚠️ Verwirrung:** Dokumentation stimmt nicht mit tatsächlicher Config überein!

#### Problem 2: Unklare Setup-Anleitung

**README.md** sagt:
```bash
docker compose up -d        # Startet PostgreSQL
pnpm run migrate           # Datenbank migrieren
pnpm run dev               # Backend starten (Port 3000)
```

**ABER:**
- Wenn Docker verwendet wird, sollte `DB_HOST=postgres` (nicht `localhost`) sein
- Die `.env` ist für lokale Entwicklung ohne Docker konfiguriert
- Keine klare Unterscheidung zwischen "Docker Setup" vs. "Lokales Setup"

### 4. Docker Volumes

**Vorhandene Volumes:**
```
payments-db         - Wird von docker-compose.yml verwendet
payments-db-local   - Unklar, woher kommt dieses?
```

**⚠️ Frage:** Welches Volume sollte verwendet werden? Gibt es Daten in beiden?

## 📋 Empfohlene Lösung

### Option 1: Lokale Entwicklung (Aktuell) ✅

**Für Entwicklung OHNE Docker:**

1. **Lokale PostgreSQL verwenden** (wie aktuell)
2. **.env Konfiguration:**
   ```bash
   DB_HOST=localhost
   DB_PORT=5432
   DB_NAME=order_hub
   DB_USER=order_hub_user
   DB_PASSWORD=local_dev_password_123
   ```

3. **Docker-Container aufräumen:**
   ```bash
   # Gestoppte Container entfernen
   docker rm payments-db paymentsmojo-postgres-1 paymentsmojo-backend-1 payments-traefik-local
   
   # Volumes prüfen (optional: behalten für zukünftige Verwendung)
   docker volume ls | grep payments
   ```

### Option 2: Docker-basiert

**Für Entwicklung MIT Docker:**

1. **.env für Docker anpassen:**
   ```bash
   DB_HOST=postgres          # Docker Service-Name
   DB_PORT=5432              # Interner Port (Docker)
   DB_NAME=order_hub
   DB_USER=order_hub_user
   DB_PASSWORD=local_dev_password_123
   ```

2. **docker-compose.yml Standardwerte anpassen:**
   ```yaml
   POSTGRES_DB: ${DB_NAME:-order_hub}      # Nicht "payments"!
   POSTGRES_USER: ${DB_USER:-order_hub_user}
   ```

3. **Port-Mapping in docker-compose.yml anpassen:**
   ```yaml
   ports:
     - "${DB_PORT:-5432}:5432"  # Oder 5433, aber dann .env anpassen!
   ```

## 🔧 Konkrete Fixes

### Fix 1: docker-compose.yml Standardwerte korrigieren

```yaml
# Vorher (Zeile 14):
POSTGRES_DB: ${DB_NAME:-payments}

# Nachher:
POSTGRES_DB: ${DB_NAME:-order_hub}
```

### Fix 2: DOCKER_SETUP.md korrigieren

```markdown
# Vorher (Zeile 11):
1. **order-hub-db** (postgres:15-alpine)

# Nachher:
1. **payments-db** (postgres:15-alpine)
   - Container-Name: `payments-db`
   - PostgreSQL Datenbank
```

### Fix 3: README.md klarer strukturieren

```markdown
## 🚀 Quick Start

### Option A: Lokale Entwicklung (ohne Docker)

```bash
# 1. Lokale PostgreSQL starten
brew services start postgresql@14

# 2. Dependencies installieren
pnpm install

# 3. Datenbank migrieren
pnpm run migrate

# 4. Backend starten
pnpm run dev
```

**⚠️ WICHTIG:** `.env` muss `DB_HOST=localhost` und `DB_PORT=5432` enthalten!

### Option B: Docker-basiert

```bash
# 1. Docker Container starten
docker compose up -d postgres

# 2. Dependencies installieren
pnpm install

# 3. Datenbank migrieren
pnpm run migrate

# 4. Backend starten
pnpm run dev
```

**⚠️ WICHTIG:** `.env` muss `DB_HOST=postgres` enthalten (Docker Service-Name)!
```

### Fix 4: Alte Container aufräumen

```bash
# Gestoppte Container entfernen
docker container prune -f

# Oder spezifisch:
docker rm payments-db paymentsmojo-postgres-1 paymentsmojo-backend-1 payments-traefik-local 2>/dev/null || true
```

## ✅ Checkliste für zukünftige Setup

- [ ] Entscheidung treffen: Docker oder lokale PostgreSQL?
- [ ] `.env` entsprechend anpassen
- [ ] `docker-compose.yml` Standardwerte korrigieren
- [ ] Dokumentation aktualisieren
- [ ] Alte Container aufräumen
- [ ] Volume-Namen prüfen und konsolidieren

## 📊 Aktueller Status

| Aspekt | Status | Bemerkung |
|--------|--------|-----------|
| Lokale PostgreSQL | ✅ Läuft | Port 5432 |
| Docker Container | ❌ Gestoppt | Mehrere alte Container |
| .env Konfiguration | ✅ Korrekt | Für lokale Entwicklung |
| docker-compose.yml | ⚠️ Standardwerte falsch | `payments` statt `order_hub` |
| Dokumentation | ⚠️ Inkonsistent | Namen stimmen nicht überein |

## 🎯 Nächste Schritte

1. **Sofort:** Aufräumen der gestoppten Docker-Container
2. **Kurzfristig:** docker-compose.yml Standardwerte korrigieren
3. **Mittelfristig:** Dokumentation aktualisieren und konsolidieren
4. **Langfristig:** Entscheidung für einheitliches Setup (Docker oder lokal)
