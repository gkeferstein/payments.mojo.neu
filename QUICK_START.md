# Quick Start - payments.mojo

**Docker-basierte lokale Entwicklung (konsistent mit Staging/Production)**

## 🚀 Schnellstart (2 Minuten)

```bash
# 1. Datenbank starten (Docker)
docker compose -f docker-compose.local-db.yml up -d

# 2. Backend starten (Hot Reload)
pnpm install
cp env.example .env
# .env anpassen: DB_HOST=localhost, DB_PORT=5432

pnpm run migrate
pnpm run dev
```

**✅ Fertig!** Backend läuft auf http://localhost:3000

## 🔍 Status prüfen

```bash
# Datenbank-Container
docker ps | grep payments-db-local

# Health-Check
curl http://localhost:3000/health | jq '.checks.database'
```

## 📚 Weitere Anleitungen

- [SETUP.md](./SETUP.md) - Detaillierte Setup-Anleitung
- [docs/DATABASE_SETUP_GUIDE.md](./docs/DATABASE_SETUP_GUIDE.md) - Datenbank-Setup im Detail
- [docs/DATABASE_BEST_PRACTICES.md](./docs/DATABASE_BEST_PRACTICES.md) - Warum Docker?
- [README.md](./README.md) - Projekt-Übersicht

## 🆘 Probleme?

```bash
# Container-Logs
docker compose -f docker-compose.local-db.yml logs

# Datenbank zurücksetzen
docker compose -f docker-compose.local-db.yml down -v
docker compose -f docker-compose.local-db.yml up -d
pnpm run migrate
```
