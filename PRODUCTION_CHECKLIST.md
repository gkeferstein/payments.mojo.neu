# 🚀 Production Deployment Checklist

## ✅ Vor dem Deployment

### 1. Secrets konfigurieren (KRITISCH!)

```bash
# 1. .env Datei erstellen
cp env.example .env

# 2. Starke Secrets generieren
openssl rand -base64 32  # Für DB_PASSWORD
openssl rand -base64 32  # Für API_KEY_SECRET
openssl rand -base64 32  # Für JWT_SECRET

# 3. .env Datei bearbeiten und alle Secrets eintragen
nano .env
```

**Wichtig:** 
- ✅ Alle Secrets müssen geändert werden (keine Default-Werte!)
- ✅ Mindestens 32 Zeichen lang
- ✅ .env ist bereits in .gitignore
- ✅ Niemals .env committen!

### 2. Logs-Verzeichnis erstellen

```bash
mkdir -p logs
chmod 755 logs
```

### 3. Docker-Compose prüfen

```bash
# Prüfe ob alle Services korrekt konfiguriert sind
docker-compose config

# Prüfe ob .env geladen wird
docker-compose config | grep -E "DB_PASSWORD|API_KEY_SECRET|JWT_SECRET|ENCRYPTION_KEY|CALLBACK_SECRET"
# Sollte NICHT "change_me_in_production" oder "default-" zeigen!
```

### 4. Datenbank-Backup einrichten

Siehe `docs/BACKUP_STRATEGY.md` für Details.

**Minimum:**
- Tägliche automatische Backups
- Retention: 30 Tage
- Backup-Cronjob eingerichtet (`./scripts/setup-backup-cronjob.sh`)
- Backup-Monitoring eingerichtet (`./scripts/monitor-backups.sh`)

**Empfohlen:**
- GPG-Verschlüsselung (setze `GPG_KEY_ID` in .env)
- S3-Upload für Offsite-Backups (setze `AWS_S3_BUCKET` in .env)
- Monitoring-Cronjob (stündlich)
- Email-Alerts bei Backup-Fehlern

## 🔧 Deployment

### Automatisiertes Deployment (Empfohlen)

**Verwende das Deployment-Script für alle kritischen Schritte:**

```bash
cd /root/payments.mojo
./scripts/deploy-production.sh
```

Das Script führt automatisch aus:
- ✅ Git Pull
- ✅ Netzwerk-Konfiguration (Traefik im mojo-network)
- ✅ Container-Stopp und -Cleanup
- ✅ Build ohne Cache
- ✅ Health Check Verifikation
- ✅ Traefik-Konfiguration Prüfung

**Siehe auch:** `docs/DEPLOYMENT_LEARNINGS.md` für detaillierte Learnings.

### Manuelles Deployment

#### 1. Git Pull & Vorbereitung

```bash
cd /root/payments.mojo

# Neueste Version holen
git pull origin main

# Netzwerk prüfen
docker network inspect mojo-network || docker network create mojo-network

# Traefik ins Netzwerk verbinden (falls nicht bereits)
docker network connect mojo-network mojo-traefik 2>/dev/null || true
```

#### 2. Alte Container stoppen

```bash
# Docker-Compose Container
docker-compose down

# Manuelle Container (falls vorhanden)
docker stop order-hub-frontend order-hub-backend order-hub-landing order-hub-db 2>/dev/null || true
docker rm order-hub-frontend order-hub-backend order-hub-landing order-hub-db 2>/dev/null || true
```

#### 3. Build

```bash
# .npmrc für Frontend kopieren
cp .npmrc order-hub-admin/.npmrc

# Build ohne Cache (für sauberen Build)
docker-compose build --no-cache backend frontend landing
```

#### 4. Start Services

```bash
# Services starten
docker-compose up -d

# Logs überwachen
docker-compose logs -f backend frontend
```

#### 5. Netzwerk-Verifikation

```bash
# Prüfe ob Traefik Container erreichen kann
docker exec mojo-traefik wget -q -O- --timeout=3 http://order-hub-frontend:3000 || {
    echo "⚠️  Traefik kann Frontend nicht erreichen!"
    docker network connect mojo-network mojo-traefik
    docker restart mojo-traefik
}
```

### 3. Secrets-Validierung prüfen

```bash
# Prüfe ob Secrets validiert wurden
docker logs order-hub-backend | grep "SECURITY"

# Sollte zeigen:
# ✅ All secrets validated - no default values detected
```

**Wenn Fehler:**
```
🚨 PRODUCTION DEPLOYMENT BLOCKED: Default secrets detected!
```
→ Prüfe .env Datei und ändere alle Secrets!

### 4. Health Check

```bash
# Health Check testen
curl http://localhost:3000/health

# Sollte zurückgeben:
# {"status":"healthy","timestamp":"...","uptime":...,"environment":"production","service":"order-hub"}
```

### 5. API-Test

```bash
# API-Key aus Admin-UI holen, dann:
curl -H "Authorization: Bearer YOUR_API_KEY" \
     http://localhost:3000/api/v1/settings
```

## 📊 Post-Deployment Verification

### 1. Logs prüfen

```bash
# Alle Logs
tail -f logs/combined.log

# Nur Errors
tail -f logs/error.log

# Docker Logs
docker logs -f order-hub-backend
```

### 2. Services prüfen

```bash
# Container Status
docker ps | grep order-hub

# Health Checks
docker inspect order-hub-backend | grep -A 10 Health
```

### 3. Datenbank-Verbindung prüfen

```bash
# DB-Container prüfen
docker exec order-hub-db pg_isready -U order_hub_user -d order_hub

# DB-Verbindung testen
docker exec order-hub-backend node dist/scripts/test-db-connection.js
```

## 🔍 Monitoring Setup

### 1. Health Check Monitoring

**Empfohlen:**
- Uptime-Kuma
- Pingdom
- Custom Monitoring

**Endpoint:** `GET /health`

### 2. Log Monitoring

```bash
# Error-Logs überwachen
tail -f logs/error.log | grep ERROR

# Oder mit Docker
docker logs -f order-hub-backend 2>&1 | grep ERROR
```

### 3. Metrics (Optional)

- Order Creation Rate
- Payment Processing Rate
- API Response Times
- Error Rates

## 🚨 Troubleshooting

### Problem: 502 Bad Gateway

**Symptom:**
```
502 Bad Gateway von Traefik
```

**Lösung:**
1. Prüfe ob Container läuft: `docker ps | grep order-hub-frontend`
2. Prüfe ob Container antwortet: `docker exec order-hub-frontend wget -q -O- http://localhost:3000`
3. Prüfe Traefik Netzwerk: `docker network inspect mojo-network | grep traefik`
4. Verbinde Traefik zum Netzwerk: `docker network connect mojo-network mojo-traefik`
5. Traefik neu starten: `docker restart mojo-traefik`

**Siehe:** `docs/DEPLOYMENT_LEARNINGS.md` für detaillierte Lösung.

### Problem: Frontend antwortet nicht (500 Error)

**Symptom:**
```
Frontend Container läuft, aber antwortet mit 500 Error
Error: @clerk/nextjs: Missing secretKey
```

**Lösung:**
1. Prüfe Clerk Keys in `.env`: `grep CLERK .env`
2. Prüfe ob Keys im Container sind: `docker exec order-hub-frontend env | grep CLERK`
3. Container mit Keys neu starten:
   ```bash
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

**Siehe:** `docs/DEPLOYMENT_LEARNINGS.md` für detaillierte Lösung.

### Problem: Secrets Validation Failed

**Symptom:**
```
🚨 PRODUCTION DEPLOYMENT BLOCKED: Default secrets detected!
```

**Lösung:**
1. Prüfe `.env` Datei
2. Stelle sicher, dass alle Secrets gesetzt sind
3. Keine Default-Werte verwenden
4. Container neu starten: `docker-compose restart backend`

### Problem: Database Connection Failed

**Symptom:**
```
getaddrinfo EAI_AGAIN order-hub-db
```

**Lösung:**
1. Prüfe `DB_HOST` in `.env` (sollte `order-hub-db` sein)
2. Prüfe Netzwerk: `docker network inspect order-hub_order-hub-network`
3. Prüfe DB-Container: `docker ps | grep order-hub-db`
4. Container neu starten: `docker-compose restart`

### Problem: SSL Connection Failed

**Symptom:**
```
Database SSL errors
```

**Lösung:**
1. Für lokale DB: `DB_SSL=false` in `.env`
2. Für externe DB: SSL-Zertifikate prüfen
3. Container neu starten: `docker-compose restart backend`

## ✅ Production Readiness Checklist

### Secrets & Sicherheit
- [ ] `.env` Datei erstellt mit allen Secrets
- [ ] Alle Secrets geändert (keine Default-Werte)
- [ ] `DB_PASSWORD` gesetzt (min. 32 Zeichen)
- [ ] `API_KEY_SECRET` gesetzt (min. 32 Zeichen)
- [ ] `JWT_SECRET` gesetzt (min. 32 Zeichen)
- [ ] `ENCRYPTION_KEY` gesetzt (min. 32 Zeichen)
- [ ] `CALLBACK_SECRET` gesetzt (min. 32 Zeichen)
- [ ] `STRIPE_SECRET_KEY` gesetzt (wenn verwendet)
- [ ] `STRIPE_WEBHOOK_SECRET` gesetzt (wenn verwendet)
- [ ] `.env` in `.gitignore` (nicht committet!)
- [ ] Secrets-Validierung erfolgreich

### Infrastructure
- [ ] Logs-Verzeichnis erstellt (`logs/`)
- [ ] Docker-Compose konfiguriert
- [ ] Health Check funktioniert
- [ ] API-Test erfolgreich

### Backups
- [ ] Backup-Script getestet (`./scripts/backup-database.sh`)
- [ ] Backup-Cronjob eingerichtet (`./scripts/setup-backup-cronjob.sh`)
- [ ] Backup-Monitoring eingerichtet (`./scripts/monitor-backups.sh`)
- [ ] Monitoring-Cronjob eingerichtet (stündlich)
- [ ] GPG-Verschlüsselung konfiguriert (optional, empfohlen)
- [ ] S3-Upload konfiguriert (optional, empfohlen)
- [ ] Restore-Test durchgeführt

### Monitoring & Alerting
- [ ] Backup-Monitoring aktiv
- [ ] Email-Alerts konfiguriert (optional)
- [ ] Better Stack Uptime konfiguriert (optional)
- [ ] Audit-Logging aktiv (`logs/audit.log`)

### Dokumentation
- [ ] Dokumentation aktualisiert
- [ ] Team informiert über Deployment
- [ ] Security Best Practices gelesen (`docs/SECURITY_BEST_PRACTICES.md`)
- [ ] Deployment Learnings gelesen (`docs/DEPLOYMENT_LEARNINGS.md`)
- [ ] Deployment-Script getestet (`./scripts/deploy-production.sh`)

### Netzwerk & Traefik
- [ ] `mojo-network` existiert
- [ ] Traefik ist im `mojo-network`
- [ ] Traefik-Konfiguration zeigt auf `order-hub-frontend:3000`
- [ ] Traefik kann Container erreichen
- [ ] Keine alten Container laufen parallel

## 🔐 Security Best Practices

1. ✅ **Secrets niemals committen**
2. ✅ **Starke Passwörter** (min. 32 Zeichen)
3. ✅ **SSL für externe DBs** (wenn möglich)
4. ✅ **Rate Limiting aktiv** (bereits implementiert)
5. ✅ **API Keys rotieren** regelmäßig
6. ✅ **Logs nicht öffentlich** zugänglich machen
7. ✅ **Updates regelmäßig** einspielen
8. ✅ **Backups regelmäßig** testen

## 📝 Notizen

- **Deployment-Datum:** _______________
- **Deployed von:** _______________
- **Version:** _______________
- **Besondere Hinweise:** _______________

---

**Wichtig:** Diese Checkliste vor jedem Production-Deployment durchgehen!






