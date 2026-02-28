# 🎓 Deployment Learnings - Production Releases

Dieses Dokument sammelt kritische Learnings aus Production-Deployments, um zukünftige Releases zu verbessern.

**Letzte Aktualisierung:** 2026-01-01

---

## 🔴 Kritische Probleme & Lösungen

### 1. Traefik Netzwerk-Konfiguration

**Problem:**
- Traefik war nicht im `mojo-network` und konnte die Container nicht erreichen
- Resultat: 502 Bad Gateway Fehler
- Traefik zeigte auf alte Container-Namen (`order-hub-admin:80` statt `order-hub-frontend:3000`)

**Lösung:**
```bash
# Traefik zum mojo-network hinzufügen
docker network connect mojo-network mojo-traefik

# Traefik neu starten
docker restart mojo-traefik
```

**Prävention:**
- ✅ Traefik muss immer im `mojo-network` sein
- ✅ Deployment-Script prüft und verbindet automatisch
- ✅ Traefik-Konfiguration (`/root/infrastructure/traefik/config/payments-routers.yml`) muss auf `order-hub-frontend:3000` zeigen

**Checkliste:**
- [ ] Traefik ist im `mojo-network`: `docker network inspect mojo-network | grep traefik`
- [ ] Traefik-Konfiguration zeigt auf `order-hub-frontend:3000`
- [ ] Traefik kann Container erreichen: `docker exec mojo-traefik wget -q -O- http://order-hub-frontend:3000`

---

### 2. Docker-Compose ContainerConfig Fehler

**Problem:**
- Docker-Compose wirft `KeyError: 'ContainerConfig'` Fehler
- Container können nicht neu erstellt werden
- Betrifft besonders Frontend-Container

**Lösung:**
```bash
# Container manuell stoppen und entfernen
docker stop order-hub-frontend && docker rm order-hub-frontend

# Dann neu starten
docker-compose up -d frontend
```

**Prävention:**
- ✅ Deployment-Script stoppt Container manuell vor `docker-compose up`
- ✅ Alte Container werden explizit entfernt
- ✅ Verwendung von `docker-compose down` vor jedem Deployment

**Checkliste:**
- [ ] Alte Container gestoppt: `docker-compose down`
- [ ] Manuelle Container entfernt: `docker ps -a | grep order-hub`
- [ ] Sauberer Start: `docker-compose up -d`

---

### 3. Clerk Keys nicht übergeben

**Problem:**
- Frontend-Container startet ohne `CLERK_SECRET_KEY` und `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
- Resultat: 500 Internal Server Error, Middleware schlägt fehl
- Container läuft, aber antwortet nicht korrekt

**Lösung:**
```bash
# Keys aus .env laden und Container mit Keys starten
source .env
docker run -d --name order-hub-frontend \
  -e NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="$NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY" \
  -e CLERK_SECRET_KEY="$CLERK_SECRET_KEY" \
  --network mojo-network \
  paymentsmojo_frontend:latest
```

**Prävention:**
- ✅ `.env` Datei muss alle Clerk Keys enthalten
- ✅ Docker-Compose liest Keys aus `.env` automatisch
- ✅ Deployment-Script validiert, dass Keys gesetzt sind

**Checkliste:**
- [ ] `.env` enthält `CLERK_SECRET_KEY` und `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
- [ ] Keys sind nicht leer und nicht "placeholder"
- [ ] Container hat Keys: `docker exec order-hub-frontend env | grep CLERK`

---

### 4. Frontend Build-Probleme

**Problem:**
- Frontend-Build schlägt fehl wegen fehlender `public` Dateien
- Build-Kontext war falsch konfiguriert
- `.npmrc` fehlte im `order-hub-admin` Verzeichnis

**Lösung:**
```yaml
# docker-compose.yml
frontend:
  build:
    context: ./order-hub-admin  # Nicht ./
    dockerfile: Dockerfile       # Nicht order-hub-admin/Dockerfile
```

**Prävention:**
- ✅ Build-Kontext ist `./order-hub-admin`
- ✅ `.npmrc` wird automatisch kopiert
- ✅ Build ohne Cache für saubere Builds

**Checkliste:**
- [ ] Build-Kontext ist korrekt: `context: ./order-hub-admin`
- [ ] `.npmrc` existiert in `order-hub-admin/`
- [ ] Build ohne Cache: `docker-compose build --no-cache frontend`

---

### 5. Alte Container laufen parallel

**Problem:**
- Alte Container (`order-hub-admin`) laufen noch parallel zu neuen Containern
- Traefik zeigt auf alte Container
- Verwirrung über welche Version läuft

**Lösung:**
```bash
# Alle alten Container stoppen
docker stop order-hub-admin 2>/dev/null || true
docker rm order-hub-admin 2>/dev/null || true

# Prüfe welche Container laufen
docker ps | grep -E "(order-hub|payments)"
```

**Prävention:**
- ✅ Deployment-Script stoppt alle alten Container
- ✅ Explizite Container-Namen in docker-compose.yml
- ✅ Prüfung auf laufende Container vor Deployment

**Checkliste:**
- [ ] Alte Container gestoppt: `docker ps | grep order-hub-admin`
- [ ] Nur neue Container laufen: `docker-compose ps`
- [ ] Traefik zeigt auf neue Container

---

### 6. Git Pull vor Deployment

**Problem:**
- Alte Version läuft, obwohl neue Version im Git ist
- Container wurden mit gecachten Layern gebaut
- Neueste Änderungen nicht sichtbar

**Lösung:**
```bash
# Immer Git Pull vor Deployment
cd /root/payments.mojo
git pull origin main

# Build ohne Cache
docker-compose build --no-cache
```

**Prävention:**
- ✅ Deployment-Script führt automatisch `git pull` aus
- ✅ Build immer ohne Cache für Production
- ✅ Git-Status wird geprüft

**Checkliste:**
- [ ] Git Pull durchgeführt: `git pull origin main`
- [ ] Auf neuestem Commit: `git log -1`
- [ ] Build ohne Cache: `--no-cache` Flag

---

## 📋 Deployment-Checkliste

### Vor dem Deployment

- [ ] `.env` Datei existiert und ist vollständig
- [ ] Alle Secrets sind gesetzt (keine "CHANGE_ME" oder "placeholder")
- [ ] Git Repository ist auf neuestem Stand
- [ ] `mojo-network` existiert
- [ ] Traefik läuft und ist im `mojo-network`

### Während des Deployments

- [ ] Alte Container gestoppt (`docker-compose down`)
- [ ] Git Pull durchgeführt
- [ ] `.npmrc` in `order-hub-admin/` vorhanden
- [ ] Images ohne Cache gebaut
- [ ] Container gestartet
- [ ] Health Checks erfolgreich

### Nach dem Deployment

- [ ] Backend Health Check: `curl http://localhost:3000/health`
- [ ] Frontend antwortet: `docker exec order-hub-frontend wget -q -O- http://localhost:3000`
- [ ] Traefik kann Container erreichen
- [ ] Website erreichbar: `https://payments.mojo-institut.de/`
- [ ] Keine 502 Fehler in Traefik-Logs

---

## 🚀 Automatisiertes Deployment

Verwende das Deployment-Script für automatische Deployments:

```bash
cd /root/payments.mojo
./scripts/deploy-production.sh
```

Das Script führt automatisch alle kritischen Schritte aus:
1. ✅ Prüft `.env` und Umgebungsvariablen
2. ✅ Git Pull
3. ✅ Netzwerk-Prüfung und -Konfiguration
4. ✅ Stoppt alte Container
5. ✅ Kopiert `.npmrc`
6. ✅ Baut Images ohne Cache
7. ✅ Startet Container
8. ✅ Prüft Health Checks
9. ✅ Verifiziert Traefik-Konfiguration

---

## 🔧 Manuelle Schritte (falls Script fehlschlägt)

### 1. Netzwerk prüfen und konfigurieren

```bash
# Prüfe ob mojo-network existiert
docker network ls | grep mojo-network

# Erstelle falls nicht vorhanden
docker network create mojo-network

# Verbinde Traefik
docker network connect mojo-network mojo-traefik
docker restart mojo-traefik
```

### 2. Container sauber stoppen

```bash
cd /root/payments.mojo
docker-compose down
docker stop order-hub-frontend order-hub-backend order-hub-landing order-hub-db 2>/dev/null
docker rm order-hub-frontend order-hub-backend order-hub-landing order-hub-db 2>/dev/null
```

### 3. Build und Start

```bash
# .npmrc kopieren
cp .npmrc order-hub-admin/.npmrc

# Build ohne Cache
docker-compose build --no-cache

# Start
docker-compose up -d
```

### 4. Verifikation

```bash
# Container Status
docker-compose ps

# Health Checks
docker exec order-hub-backend wget -q -O- http://localhost:3000/health
docker exec order-hub-frontend wget -q -O- http://localhost:3000

# Traefik Verbindung
docker exec mojo-traefik wget -q -O- http://order-hub-frontend:3000
```

---

## 📝 Traefik-Konfiguration

**Wichtig:** Die Traefik-Konfiguration muss auf den neuen Container zeigen:

```yaml
# /root/infrastructure/traefik/config/payments-routers.yml
payments-admin-service:
  loadBalancer:
    servers:
      - url: "http://order-hub-frontend:3000"  # Nicht order-hub-admin:80!
```

Nach Änderung:
```bash
docker restart mojo-traefik
```

---

## 🎯 Best Practices

1. **Immer Git Pull vor Deployment**
   - Stelle sicher, dass die neueste Version verwendet wird

2. **Build ohne Cache für Production**
   - Verhindert Probleme mit gecachten Layern

3. **Netzwerk-Konfiguration prüfen**
   - Traefik muss im `mojo-network` sein

4. **Container-Namen konsistent halten**
   - Verwendet die Namen aus `docker-compose.yml`

5. **Health Checks warten**
   - Services brauchen Zeit zum Starten

6. **Logs prüfen bei Problemen**
   - `docker logs order-hub-frontend --tail 50`
   - `docker logs mojo-traefik --tail 50`

---

## 🔍 Troubleshooting

### Problem: 502 Bad Gateway

**Prüfen:**
1. Container läuft: `docker ps | grep order-hub-frontend`
2. Container antwortet: `docker exec order-hub-frontend wget -q -O- http://localhost:3000`
3. Traefik im Netzwerk: `docker network inspect mojo-network | grep traefik`
4. Traefik kann Container erreichen: `docker exec mojo-traefik wget -q -O- http://order-hub-frontend:3000`

**Lösung:**
```bash
docker network connect mojo-network mojo-traefik
docker restart mojo-traefik
```

### Problem: Frontend antwortet nicht

**Prüfen:**
1. Clerk Keys gesetzt: `docker exec order-hub-frontend env | grep CLERK`
2. Container Logs: `docker logs order-hub-frontend --tail 30`

**Lösung:**
```bash
# Container mit Keys neu starten
docker stop order-hub-frontend && docker rm order-hub-frontend
source .env
docker run -d --name order-hub-frontend \
  --network mojo-network \
  -e NEXT_PUBLIC_API_URL=https://dev.payments.mojo-institut.de/api/v1 \
  -e NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="$NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY" \
  -e CLERK_SECRET_KEY="$CLERK_SECRET_KEY" \
  --restart unless-stopped \
  paymentsmojo_frontend:latest
```

---

**Wichtig:** Diese Learnings sollten bei jedem Production-Deployment beachtet werden!


