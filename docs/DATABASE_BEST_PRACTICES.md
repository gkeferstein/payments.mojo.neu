# Datenbank Best Practices - payments.mojo

**Datum:** 2026-01-16  
**Status:** ✅ Empfehlung für konsistente Docker-basierte Entwicklung

## 🎯 Zusammenfassung

**Ja, du hast absolut recht!** Für professionelle Entwicklung sollte die Infrastruktur **überall gleich** sein:

- ✅ **Lokale Entwicklung:** Docker (PostgreSQL in Container)
- ✅ **Staging:** Docker Compose
- ✅ **Production:** Docker Compose / Kubernetes

**Warum?**
- Konsistenz über alle Umgebungen
- Reduziert "works on my machine" Probleme
- Einfacher zu debuggen
- Team-Onboarding einfacher
- Production-ähnliche Umgebung auch lokal

## 📊 Aktueller Stand im MOJO Ökosystem

### Andere Projekte (Best Practices)

| Projekt | Lokal | Staging | Production |
|---------|-------|---------|------------|
| **campus.mojo** | ✅ Docker (Port 5434) | ✅ Docker Compose | ✅ Docker Compose |
| **auth.mojo** | ✅ Docker (`docker-compose.dev.yml`) | ✅ Docker Compose | ✅ Docker Compose |
| **help.mojo** | ✅ Docker (Port 5437) | ❓ | ❓ |
| **payments.mojo** | ❌ Lokale PostgreSQL | ✅ Docker Compose | ✅ Docker Compose |

**⚠️ Problem:** payments.mojo ist **inkonsistent** - nur hier läuft lokale PostgreSQL!

## 🔍 Vergleich: Docker vs. Lokale PostgreSQL

### Lokale PostgreSQL (Aktuell)

**Vorteile:**
- ✅ Schneller Start (kein Container)
- ✅ Weniger Ressourcen-Verbrauch
- ✅ Direkter Zugriff (keine Port-Mapping-Komplexität)

**Nachteile:**
- ❌ **Unterschiedlich zu Staging/Production**
- ❌ Port-Konflikte mit anderen Services
- ❌ System-Abhängig (macOS, Linux, Windows unterschiedlich)
- ❌ Schwerer zu resetten (Daten persistieren)
- ❌ Team-Onboarding komplexer
- ❌ "Works on my machine" Probleme

### Docker (Empfohlen)

**Vorteile:**
- ✅ **Konsistent mit Staging/Production**
- ✅ Isoliert (keine System-Abhängigkeiten)
- ✅ Einfach zu resetten (`docker compose down -v`)
- ✅ Einfaches Team-Onboarding
- ✅ Versionierung möglich (PostgreSQL 14, 15, 16)
- ✅ Port-Konflikte vermeidbar
- ✅ Production-ähnliche Umgebung

**Nachteile:**
- ⚠️ Etwas langsamerer Start (Container-Start)
- ⚠️ Etwas mehr Ressourcen (Docker-Overhead)

**Verdikt:** Die Nachteile sind minimal, die Vorteile sind **massiv**! ✅

## ✅ Empfohlene Lösung

### Setup: Docker für lokale Entwicklung (wie andere Projekte)

**Warum wie andere Projekte?**
- campus.mojo: `docker-compose.local-db.yml` (Port 5434)
- auth.mojo: `docker-compose.dev.yml` (Port 5433)
- help.mojo: `docker-compose.local-db.yml` (Port 5437)

**payments.mojo sollte:**
- Docker für Datenbank verwenden (Port 5432 oder 5433)
- Konsistent mit anderen Projekten sein
- Dokumentation entsprechend aktualisieren

### Konkrete Umsetzung

#### 1. Docker für Datenbank in lokaler Entwicklung

**Option A: Nur Datenbank in Docker (Empfohlen)**

```yaml
# docker-compose.local-db.yml (neu erstellen)
services:
  postgres:
    image: postgres:15-alpine
    container_name: payments-db-local
    environment:
      POSTGRES_DB: order_hub
      POSTGRES_USER: order_hub_user
      POSTGRES_PASSWORD: local_dev_password_123
    volumes:
      - payments-db-local:/var/lib/postgresql/data
    ports:
      - "5432:5432"  # Oder 5433 wenn 5432 belegt
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U order_hub_user"]
      interval: 10s
      timeout: 5s
      retries: 5
    restart: unless-stopped
    networks:
      - mojo-network

volumes:
  payments-db-local:
    name: payments-db-local

networks:
  mojo-network:
    external: true
```

**Verwendung:**
```bash
# Nur Datenbank starten
docker compose -f docker-compose.local-db.yml up -d

# Backend lokal starten (Hot Reload)
DB_HOST=localhost DB_PORT=5432 pnpm run dev
```

**Option B: Vollständiges Docker-Setup**

```bash
# Alles in Docker (wie Staging/Production)
docker compose -f docker-compose.yml -f docker-compose.local.yml up -d
```

#### 2. .env für Docker-Setup anpassen

**Für lokale Entwicklung mit Docker:**

```bash
# .env.local (wird nicht committed)
DB_HOST=localhost      # Für lokale DB im Docker-Container
DB_PORT=5432           # Port-Mapping von Docker
DB_NAME=order_hub
DB_USER=order_hub_user
DB_PASSWORD=local_dev_password_123
DB_SSL=false
```

**Für Backend in Docker:**

```bash
# Backend-Container verwendet:
DB_HOST=postgres       # Docker Service-Name
DB_PORT=5432           # Interner Port
```

#### 3. README/SETUP aktualisieren

**Empfohlene Dokumentation:**

```markdown
## Lokale Entwicklung

### Option A: Docker für Datenbank (Empfohlen ✅)

```bash
# 1. Datenbank starten (Docker)
docker compose -f docker-compose.local-db.yml up -d

# 2. Dependencies installieren
pnpm install

# 3. Datenbank migrieren
pnpm run migrate

# 4. Backend starten (lokales Hot Reload)
pnpm run dev
```

**Warum Docker?**
- Konsistent mit Staging/Production
- Einfach zu resetten (`docker compose down -v`)
- Keine System-Abhängigkeiten

### Option B: Vollständig lokal (Alternative)

```bash
# Lokale PostgreSQL installieren und starten
brew services start postgresql@14
createdb order_hub
createuser order_hub_user

# Backend starten
pnpm run dev
```

**⚠️ Nicht empfohlen:** Unterschiedlich zu anderen Umgebungen
```

## 🔄 Migration von lokaler zu Docker

### Schritt-für-Schritt

1. **Lokale PostgreSQL beibehalten (optional)**
   - Für Migration auf Docker vorbereiten
   - Daten exportieren falls nötig

2. **docker-compose.local-db.yml erstellen**
   - Siehe oben (Option A)

3. **Docker-Datenbank starten**
   ```bash
   docker compose -f docker-compose.local-db.yml up -d
   ```

4. **Migrationen ausführen**
   ```bash
   pnpm run migrate
   ```

5. **Lokale PostgreSQL stoppen (optional)**
   ```bash
   brew services stop postgresql@14
   ```

6. **Dokumentation aktualisieren**
   - README.md
   - SETUP.md
   - DOCKER_SETUP.md

## 📋 Vergleich: Staging & Production

### Staging

**Setup:** Docker Compose
```bash
docker compose -f docker-compose.yml -f docker-compose.staging.yml up -d
```

**Datenbank:**
- Container: `payments-db-staging`
- Volume: `payments-db-staging`
- Network: `mojo-network` (external)
- Keine externen Ports (nur intern)

### Production

**Setup:** Docker Compose
```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

**Datenbank:**
- Container: `payments-db-prod`
- Volume: `payments-db-prod`
- Network: `mojo-network` (external)
- Keine externen Ports (nur intern)
- Resource Limits: 2 CPU / 1GB RAM

### Lokal (Empfohlen)

**Setup:** Docker Compose (nur DB) oder vollständig
```bash
# Nur DB
docker compose -f docker-compose.local-db.yml up -d

# Oder vollständig
docker compose -f docker-compose.yml -f docker-compose.local.yml up -d
```

**Datenbank:**
- Container: `payments-db-local`
- Volume: `payments-db-local`
- Network: `mojo-network` (external) oder `payments-network`
- Port: `5432:5432` (für lokalen Zugriff)

**✅ Konsistenz:** Alle Umgebungen verwenden Docker!

## 🎯 Empfehlung

### Kurzfristig (Jetzt)

1. ✅ **Docker für Datenbank einführen**
   - `docker-compose.local-db.yml` erstellen
   - Lokale PostgreSQL kann weiterlaufen (optional)
   - Schrittweise Migration

2. ✅ **Dokumentation aktualisieren**
   - README.md: Docker als empfohlene Option
   - SETUP.md: Docker-First Ansatz
   - Best Practices dokumentieren

### Mittelfristig (Nächste Woche)

1. ✅ **Lokale PostgreSQL als Alternative dokumentieren**
   - Für Entwickler die es bevorzugen
   - Aber Docker als Standard

2. ✅ **Team-Onboarding vereinfachen**
   - Docker-Setup dokumentieren
   - Scripts für einfachen Start

### Langfristig (Konsistenz)

1. ✅ **Alle Umgebungen Docker-basiert**
   - Lokal: Docker
   - Staging: Docker Compose
   - Production: Docker Compose / Kubernetes

2. ✅ **Einheitliche Konfiguration**
   - Gleiche Container-Namen-Konventionen
   - Gleiche Network-Struktur
   - Gleiche Volume-Namen

## 📚 Best Practices Referenz

### Andere Projekte als Vorbild

**campus.mojo:**
```bash
# Lokale DB in Docker
docker compose -f docker/compose.local-db.yml up -d
# Port: 5434
```

**auth.mojo:**
```bash
# Lokale DB in Docker
docker compose -f docker-compose.dev.yml up db -d
# Port: 5433
```

**help.mojo:**
```bash
# Lokale DB in Docker
docker compose -f docker-compose.local-db.yml up -d
# Port: 5437
```

**payments.mojo (sollte werden):**
```bash
# Lokale DB in Docker
docker compose -f docker-compose.local-db.yml up -d
# Port: 5432 (oder 5433 wenn belegt)
```

## ✅ Checkliste für Migration

- [ ] `docker-compose.local-db.yml` erstellen
- [ ] `.env.local` für Docker-Setup dokumentieren
- [ ] README.md aktualisieren (Docker als empfohlen)
- [ ] SETUP.md aktualisieren
- [ ] Datenbank-Migrationen testen
- [ ] Team informieren
- [ ] Optional: Lokale PostgreSQL stoppen
- [ ] Optional: Alte Docker-Container aufräumen

## 🎓 Fazit

**Du hast absolut recht:**
- ✅ Professionelle Entwicklung = Konsistenz über alle Umgebungen
- ✅ Docker überall = Reduziert Probleme
- ✅ Team-Onboarding einfacher
- ✅ Production-ähnliche Umgebung auch lokal

**Empfehlung:** Migration zu Docker für lokale Entwicklung (wie alle anderen Projekte)!
