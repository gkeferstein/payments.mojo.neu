# Setup-Anleitung für neue Entwickler

> **Schnellstart für lokale Entwicklung** – Alles was du brauchst, um loszulegen

## Voraussetzungen

- ✅ Node.js >= 20.20.0
- ✅ pnpm >= 9.15.0 (Package Manager)
- ✅ Docker & Docker Compose
- ✅ Git

## Schnellstart (5 Minuten)

### 1. Repositories klonen

**WICHTIG:** Du brauchst sowohl das Projekt-Repository als auch `platform.mojo` für die zentrale Dokumentation.

```bash
# Projekt-Repository klonen
git clone git@github.com:gkeferstein/payments.mojo.git
cd payments.mojo

# Platform-Repository klonen (für zentrale Dokumentation)
# WICHTIG: Muss im gleichen Verzeichnis wie payments.mojo sein!
cd ..
git clone git@github.com:gkeferstein/platform.mojo.git
cd payments.mojo
```

**Struktur sollte so aussehen:**
```
~/projects/
├── payments.mojo/      # ← Dein Projekt
└── platform.mojo/      # ← Zentrale Dokumentation (PFLICHT!)
```

**Warum `platform.mojo`?**
- Zentrale Dokumentation für alle MOJO-Projekte
- Coding Standards und Konventionen
- `.cursorrules` verweisen auf lokale Pfade (`/root/projects/platform.mojo/docs/...`)
- Templates und Scripts für neue Projekte
- Lokale Links in der Dokumentation funktionieren nur mit lokalem Repository

### 2. Lokale Entwicklung starten

**Option A: Docker für Datenbank + Lokales Backend (Empfohlen ✅)**

**Warum diese Option?**
- ✅ Konsistent mit Staging/Production (Docker für DB)
- ✅ Hot Reload für schnelle Entwicklung (lokales Backend)
- ✅ Einfach zu resetten (`docker compose -f docker-compose.local-db.yml down -v`)
- ✅ Gleiche PostgreSQL-Version wie Production

```bash
# 1. Datenbank starten (Docker)
docker compose -f docker-compose.local-db.yml up -d

# 2. Dependencies installieren
pnpm install

# 3. Umgebungsvariablen kopieren
cp env.example .env
# .env anpassen: DB_HOST=localhost, DB_PORT=5432

# 4. Datenbank migrieren
pnpm run migrate

# 5. Backend starten (Hot Reload)
pnpm run dev
```

**Verfügbare URLs:**
- API: http://localhost:3000/api
- Health: http://localhost:3000/health

**Option B: Vollständiges Docker-Setup (Mit Traefik)**

```bash
docker compose -f docker-compose.yml -f docker-compose.local.yml up -d
```

**Verfügbare URLs:**
- Frontend: http://localhost
- API: http://api.localhost/api
- Health: http://api.localhost/health
- Traefik Dashboard: http://localhost:8080/dashboard/

**Option C: Lokale PostgreSQL (Nicht empfohlen ⚠️)**

```bash
# Lokale PostgreSQL installieren und starten
brew services start postgresql@14
createdb order_hub
createuser order_hub_user

# Backend starten
pnpm install
cp env.example .env
pnpm run migrate
pnpm run dev
```

**⚠️ Nicht empfohlen:** Unterschiedlich zu Staging/Production, kann zu "works on my machine" Problemen führen

### 3. Health Check testen

```bash
# Option A (Docker DB + lokales Backend)
curl http://localhost:3000/health

# Option B (Vollständiges Docker-Setup)
curl http://api.localhost/health
```

## Nächste Schritte

1. **Environment-Variablen konfigurieren**
   - Siehe `env.example` für alle Optionen
   - Wichtig: `AUTH_INTERNAL_SECRET`, `DB_PASSWORD`, `AUTH_API_URL`, etc.
   - Detaillierte Anleitung: Siehe [ENV_SETUP_GUIDE.md](../payments.mojo.frontend/ENV_SETUP_GUIDE.md)

2. **Datenbank-Migrationen ausführen**
   ```bash
   # Option A (Docker DB + lokales Backend)
   pnpm run migrate
   
   # Option B (Vollständiges Docker-Setup)
   docker compose -f docker-compose.yml -f docker-compose.local.yml exec backend pnpm run migrate
   ```

3. **API Keys einrichten**
   - Siehe [docs/API_KEY_SETUP.md](docs/API_KEY_SETUP.md)

## Troubleshooting

### Port 80 bereits belegt

```yaml
# In docker-compose.local.yml anpassen:
traefik:
  ports:
    - "8080:80"      # HTTP auf Port 8080
```

### Services starten nicht

```bash
# Logs prüfen
docker compose -f docker-compose.yml -f docker-compose.local.yml logs

# Netzwerk prüfen
docker network ls | grep mojo-local-network
```

### Weitere Hilfe

- 📖 [README.md](README.md) - Vollständige Projekt-Dokumentation
- 📖 [Lokale Entwicklung](README.md#lokale-entwicklung) - Detaillierte Anleitung
- 📖 [Zentrale Dokumentation](../../platform.mojo/docs/) - Platform-weite Standards (lokal)
- 📖 [Zentrale Dokumentation (GitHub)](https://github.com/gkeferstein/platform.mojo/tree/main/docs) - Falls `platform.mojo` nicht lokal vorhanden

## Wichtige Dateien

- `docker-compose.local.yml` - Lokale Traefik-Konfiguration
- `traefik.local.yml` - Traefik-Settings für lokale Entwicklung
- `env.example` - Environment-Variablen Template
- `docs/` - Projekt-spezifische Dokumentation

---

**Fragen?** Siehe [README.md](README.md) oder die [zentrale Dokumentation](https://github.com/gkeferstein/platform.mojo).

