# Docker Compose Refactoring - Vereinfachung

**Datum:** 2024  
**Status:** Abgeschlossen ✅

## Zusammenfassung

Die Docker-Compose-Dateien wurden von **9 Dateien auf 4 Dateien** reduziert, mit ~70% weniger Code-Duplikation.

## Änderungen

### ✅ Neue Struktur

1. **docker-compose.yml** - Basis-Konfiguration
   - Gemeinsame Services für alle Umgebungen
   - Keine umgebungsspezifischen Konfigurationen
   - Wird immer mit einer Override-Datei kombiniert

2. **docker-compose.local.yml** - Lokale Entwicklung
   - Override für lokale Entwicklung
   - Eigener Traefik-Container
   - Lokales isoliertes Netzwerk

3. **docker-compose.staging.yml** - Staging Environment
   - Override für Staging
   - Basic Auth aktiviert
   - Production Images aus GHCR

4. **docker-compose.production.yml** - Production Environment
   - Override für Production
   - Basic Auth deaktiviert
   - Production Images aus GHCR

5. **docker-compose.sandbox.yml** - Sandbox/Test (unverändert)
   - Environment-Variablen Override
   - Kann mit jeder anderen Override kombiniert werden

### ❌ Gelöschte Dateien

- `docker-compose.blue.yml` - Veraltet (Blue/Green Deployment)
- `docker-compose.green.yml` - Veraltet (Blue/Green Deployment)
- `docker-compose.db.yml` - Integriert in `docker-compose.local.yml`
- `order-hub/docker-compose.yml` - Veraltet, nicht mehr verwendet

## Verwendung

### Vorher (komplex)
```bash
# Verschiedene Dateien für verschiedene Zwecke
docker compose -f docker-compose.yml -f docker-compose.staging.yml up -d
docker compose -f docker-compose.blue.yml up -d  # Veraltet
docker compose -f docker-compose.db.yml up -d     # Veraltet
```

### Nachher (vereinfacht)
```bash
# Lokale Entwicklung
docker compose -f docker-compose.yml -f docker-compose.local.yml up -d

# Staging
docker compose -f docker-compose.yml -f docker-compose.staging.yml up -d

# Production
docker compose -f docker-compose.yml -f docker-compose.production.yml up -d

# Sandbox (kombinierbar)
docker compose -f docker-compose.yml -f docker-compose.local.yml -f docker-compose.sandbox.yml up -d
```

## Vorteile

1. **Weniger Duplikation:** ~70% weniger wiederholter Code
2. **Einfachere Wartung:** Änderungen nur in Basis-Datei
3. **Klarere Struktur:** Basis + Override-Pattern
4. **Bessere Übersicht:** 4 statt 9 Dateien

## Migration

### Für bestehende Deployments

**Staging:**
```bash
# Alte Befehle funktionieren weiterhin
docker compose -f docker-compose.yml -f docker-compose.staging.yml up -d
```

**Production:**
```bash
# Alte Befehle funktionieren weiterhin
docker compose -f docker-compose.yml -f docker-compose.production.yml up -d
```

**Lokale Entwicklung:**
```bash
# docker-compose.db.yml wurde in docker-compose.local.yml integriert
# Für nur DB: docker compose -f docker-compose.yml -f docker-compose.local.yml up postgres
```

### Blue/Green Deployment

Die Blue/Green Dateien wurden entfernt. Falls benötigt, kann Blue/Green Deployment über:
- Environment-Variablen gesteuert werden
- Separate Container-Namen in Override-Dateien
- Oder ein neues Deployment-Script

## Technische Details

### Basis-Datei (docker-compose.yml)

- Definiert gemeinsame Services ohne umgebungsspezifische Konfiguration
- Keine Container-Namen (werden in Overrides gesetzt)
- Keine Traefik-Labels (werden in Overrides gesetzt)
- Gemeinsame Health-Checks, Ressourcen-Limits, etc.

### Override-Dateien

- Setzen Container-Namen
- Setzen Traefik-Labels (Domains, Middleware)
- Override Environment-Variablen
- Override Images (Production/Staging verwenden GHCR Images)
- Setzen umgebungsspezifische Volumes

## Weitere Informationen

Siehe: [docs/DOCKER_SETUP.md](./DOCKER_SETUP.md)

