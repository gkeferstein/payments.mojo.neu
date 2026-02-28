# Deployment-Dokumentation - Payments.MOJO

## 🎯 Übersicht

**Aktueller Stand:**
- **DEV Server**: 116.203.109.90 (dev.mojo-institut.de) - Hier entwickeln wir
- **PROD Server**: Wird über GitHub Secrets konfiguriert - Hier wird deployed

**Deployment-Strategie:**
- `main` Branch → Automatisches Deployment auf **PRODUCTION Server**
- `develop` Branch → Kein automatisches Deployment (manuell auf DEV)

## 🔐 GitHub Secrets Konfiguration

Für die CI/CD Pipeline müssen folgende Secrets in GitHub konfiguriert werden:

### Production Environment (ERFORDERLICH)

1. **DEPLOY_SERVER**
   - Beschreibung: IP-Adresse oder Hostname des **Production-Servers**
   - Beispiel: `prod.mojo-institut.de` oder `123.456.789.0`
   - ⚠️ **WICHTIG**: Das ist NICHT der DEV-Server (116.203.109.90)!
   - Wo setzen: GitHub Repository → Settings → Secrets and variables → Actions → New repository secret

2. **SSH_PRIVATE_KEY**
   - Beschreibung: SSH Private Key für Zugriff auf **Production-Server**
   - Format: Vollständiger Private Key (inkl. `-----BEGIN OPENSSH PRIVATE KEY-----` und `-----END OPENSSH PRIVATE KEY-----`)
   - ⚠️ **WICHTIG**: Das ist NICHT der DEV-Server Key!
   - Wo setzen: GitHub Repository → Settings → Secrets and variables → Actions → New repository secret

## 🚀 Deployment-Workflow

### Production Deployment (main Branch)

- **Trigger**: Push auf `main` Branch
- **Server**: Production-Server (DEPLOY_SERVER Secret)
- **Environment**: Production
- **Automatisch**: Ja, bei jedem Push auf `main`
- **Besonderheiten**:
  - Strikte Health Checks
  - Automatischer Rollback bei Fehlern
  - Backup vor Deployment (mit automatischer Bereinigung)
  - Automatische Backup-Bereinigung (Retention: 30 Tage)
  - Production Environment-Variablen

### Development (develop Branch)

- **Kein automatisches Deployment**
- Manuelles Deployment auf DEV-Server bei Bedarf
- DEV-Server: 116.203.109.90 (dev.mojo-institut.de)

## 📋 Deployment-Schritte

Die Pipeline führt automatisch folgende Schritte aus:

1. **Test & Build**
   - Installiert Dependencies
   - Führt Linter aus
   - Führt Type-Check aus
   - Führt Tests aus
   - Baut Backend
   - Baut Frontend

2. **Production Deployment**
   - Checkout Code auf Production-Server
   - Git Pull von `main` Branch
   - Port aus `docs/PORT.md` extrahieren
   - Backup erstellen (mit automatischer Bereinigung)
   - Docker Compose Services starten
   - Database Migrations ausführen
   - Health Checks durchführen
   - nginx-Konfiguration aktualisieren

## 💾 Backup-Strategie

### Automatische Backups

Bei jedem Deployment wird automatisch ein Backup erstellt:
- **Speicherort**: `/root/backups/payments.mojo-YYYYMMDD-HHMMSS/`
- **Inhalt**: `.env` Datei (mit allen Secrets)
- **Format**: Zeitstempel-basiert (z.B. `payments.mojo-20251213-143022`)

### Automatische Bereinigung

Die Pipeline bereinigt automatisch alte Backups:
- **Retention**: 30 Tage
- **Automatisch**: Bei jedem Deployment
- **Löscht**: Alle Backups älter als 30 Tage
- **Zeigt**: Anzahl verbleibender Backups und Gesamtgröße

### Backup-Verwaltung

**Manuelle Bereinigung** (falls nötig):
```bash
# Auf Production-Server
# Zeige alle Backups
ls -lh /root/backups/

# Lösche manuell (Vorsicht!)
rm -rf /root/backups/payments.mojo-YYYYMMDD-HHMMSS
```

**Backup wiederherstellen**:
```bash
# Auf Production-Server
cd /root/payments.mojo
cp /root/backups/payments.mojo-YYYYMMDD-HHMMSS/.env .env
```

## 🔍 Health Checks

Die Pipeline führt automatisch Health Checks durch:

- **Backend**: `http://localhost:$PORT/health`
- **Frontend**: `http://localhost:$ADMIN_PORT/`

Bei fehlgeschlagenen Health Checks wird das Deployment abgebrochen und ein Rollback durchgeführt.

## 🔄 Rollback-Strategie

Bei fehlgeschlagenen Health Checks oder Migrations wird automatisch ein Rollback durchgeführt:

1. Container werden gestoppt
2. Deployment wird abgebrochen
3. Fehler wird geloggt
4. GitHub Actions zeigt Fehler an

### Manueller Rollback auf Production

Falls ein manueller Rollback notwendig ist:

```bash
# Auf Production-Server einloggen
ssh root@<PRODUCTION_SERVER>

# Projektverzeichnis
cd /root/payments.mojo

# Container stoppen
docker compose down

# Zu vorherigem Commit zurückkehren
git reset --hard HEAD~1  # Oder zu einem bestimmten Commit

# Container neu starten
docker compose up -d --build
```

## 📝 Checkliste vor Production-Deployment

- [ ] Alle Tests bestehen
- [ ] Linter-Fehler behoben
- [ ] Type-Check erfolgreich
- [ ] Database Migrations getestet
- [ ] Environment-Variablen auf Production-Server korrekt gesetzt
- [ ] Secrets in GitHub konfiguriert:
  - [ ] `DEPLOY_SERVER` (Production-Server IP/Hostname)
  - [ ] `SSH_PRIVATE_KEY` (Production-Server SSH-Key)
- [ ] Health Checks funktionieren lokal
- [ ] Backup-Strategie vorhanden
- [ ] Code auf `main` Branch gepusht

## 🐛 Troubleshooting

### Deployment schlägt fehl

1. **Prüfe GitHub Actions Logs**
   - Repository → Actions → Workflow Run → Job → Step
   - Suche nach Fehlermeldungen

2. **Prüfe Production-Server-Logs**
   ```bash
   ssh root@<PRODUCTION_SERVER>
   cd /root/payments.mojo
   docker compose logs
   ```

3. **Prüfe nginx-Konfiguration**
   ```bash
   nginx -t
   systemctl status nginx
   ```

### Health Check schlägt fehl

1. **Prüfe Container-Status**
   ```bash
   docker compose ps
   ```

2. **Prüfe Container-Logs**
   ```bash
   docker compose logs backend
   docker compose logs admin
   ```

3. **Prüfe Port-Verfügbarkeit**
   ```bash
   curl http://localhost:$PORT/health
   curl http://localhost:$ADMIN_PORT/
   ```

### Migrationen schlagen fehl

1. **Prüfe Migration-Logs**
   ```bash
   docker compose exec backend npm run migrate:status
   docker compose logs backend | grep -i migration
   ```

2. **Manuelle Migration**
   ```bash
   docker compose exec -e NODE_ENV=production backend npm run migrate
   ```

## 🔒 Sicherheit

- **NIEMALS** Secrets im Code committen
- **NIEMALS** Server-IPs hardcoden
- **IMMER** GitHub Secrets verwenden
- **IMMER** Separate Keys für Production verwenden
- **NIEMALS** Production-Secrets auf DEV-Server verwenden

## 📞 Support

Bei Problemen mit dem Deployment:
1. Prüfe GitHub Actions Logs
2. Prüfe Production-Server-Logs
3. Kontaktiere DevOps-Team

## 🎯 Workflow-Zusammenfassung

```
┌─────────────────┐
│  Code auf main  │
│   Branch push   │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  GitHub Actions │
│  Tests & Build  │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Deploy to PROD │
│   (automatisch)  │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Production     │
│   Server        │
└─────────────────┘
```

**Wichtig**: Nur `main` Branch wird automatisch auf Production deployed!
