# Production Deployment: Backup-Konfiguration

## ✅ Was wird automatisch eingerichtet

Die Production-Deployment-Pipeline richtet automatisch ein:

1. ✅ **Backup-Scripts** werden auf den Server kopiert
2. ✅ **Cronjobs** werden automatisch konfiguriert (`./scripts/setup-cron.sh --non-interactive`)
3. ✅ **Grundlegende .env Datei** wird erstellt mit:
   - `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` (für Backups)
   - `BACKUP_DIR=./backups`
   - `BACKUP_RETENTION_DAYS=30`

---

## ⚠️ Was muss manuell konfiguriert werden

Nach dem ersten Deployment müssen folgende Variablen **manuell** in `.env` auf dem Server hinzugefügt werden:

### Auf dem Production-Server:

```bash
# SSH zum Server
ssh github@your-production-server

# .env Datei bearbeiten
cd /root/projects/payments.mojo
nano .env

# Folgende Zeilen hinzufügen:
S3_BUCKET=payments-mojo-backups-prod-eu-central-1
AWS_ACCESS_KEY_ID=your-aws-access-key
AWS_SECRET_ACCESS_KEY=your-aws-secret-key
AWS_REGION=eu-central-1
HEARTBEAT_URL=https://uptime.betterstack.com/api/v1/heartbeat/YOUR_TOKEN
```

**Warum manuell?**
- S3 Credentials sollten nicht in GitHub Secrets sein (da wir Server-Cronjobs nutzen)
- Sicherheit: Credentials bleiben auf dem Server
- Flexibilität: Jeder Server kann eigene S3-Bucket/Region haben

---

## 📋 Post-Deployment Checkliste

Nach jedem Deployment:

- [ ] Prüfe ob Cronjobs existieren: `crontab -l | grep backup`
- [ ] Prüfe ob `.env` S3-Variablen hat: `grep -E "S3_BUCKET|HEARTBEAT" .env`
- [ ] Teste lokalen Backup: `./scripts/backup-local-2h.sh`
- [ ] Teste S3-Backup: `./scripts/backup-s3-daily.sh`
- [ ] Prüfe Heartbeat (wenn konfiguriert) im Monitoring-Dashboard

---

## 🔧 Manuelle Setup-Schritte (nur beim ersten Deployment)

### 1. S3-Credentials hinzufügen

```bash
# Auf Production-Server
cd /root/projects/payments.mojo
nano .env

# Hinzufügen:
S3_BUCKET=payments-mojo-backups-prod-eu-central-1
AWS_ACCESS_KEY_ID=your-access-key
AWS_SECRET_ACCESS_KEY=your-secret-key
AWS_REGION=eu-central-1
```

### 2. Heartbeat-URL hinzufügen (optional, empfohlen)

```bash
# In .env Datei:
HEARTBEAT_URL=https://uptime.betterstack.com/api/v1/heartbeat/YOUR_TOKEN
```

### 3. Ersten Backup testen

```bash
# Lokalen Backup testen
./scripts/backup-local-2h.sh

# S3-Backup testen (mit Heartbeat)
./scripts/backup-s3-daily.sh

# Prüfe ob Backup erstellt wurde
ls -lh backups/

# Prüfe ob S3-Upload funktioniert (wenn AWS CLI installiert)
aws s3 ls s3://$S3_BUCKET/backups/ --region eu-central-1
```

---

## ✅ Verifizierung

### Cronjobs prüfen

```bash
crontab -l | grep backup

# Sollte zeigen:
# 0 */2 * * * /root/projects/payments.mojo/scripts/backup-local-2h.sh >> /root/projects/payments.mojo/backups/cron.log 2>&1
# 0 2 * * * /root/projects/payments.mojo/scripts/backup-s3-daily.sh >> /root/projects/payments.mojo/backups/cron.log 2>&1
```

### Backup-Logs prüfen

```bash
tail -f backups/backup.log
tail -f backups/cron.log
```

### S3-Backups prüfen

```bash
# Liste aller S3-Backups
aws s3 ls s3://$S3_BUCKET/backups/ --region eu-central-1
```

---

## 🔄 Bei jedem neuen Deployment

Die Pipeline richtet automatisch ein:
- ✅ Cronjobs (werden aktualisiert falls Scripts geändert wurden)
- ✅ .env Datei (wird mit DB-Variablen erstellt/aktualisiert)

**Manuell prüfen:**
- ✅ S3-Variablen sind noch in .env vorhanden (werden nicht überschrieben)
- ✅ Heartbeat-URL ist noch vorhanden

---

## ❓ FAQ

**Q: Werden meine S3-Credentials bei jedem Deployment überschrieben?**
A: Nein, die Pipeline erstellt nur eine Basis-.env Datei. Deine manuell hinzugefügten S3-Variablen bleiben erhalten.

**Q: Was wenn ich S3-Variablen vergessen habe hinzuzufügen?**
A: Die Backups funktionieren trotzdem lokal, aber S3-Upload wird übersprungen. Füge einfach die Variablen in .env hinzu.

**Q: Kann ich die S3-Variablen auch über GitHub Secrets setzen?**
A: Nein, da wir Server-Cronjobs nutzen, nicht GitHub Actions. Die Credentials gehören auf den Server.

**Q: Wie aktualisiere ich die Backup-Scripts nach Code-Änderungen?**
A: Einfach neu deployen - die Scripts werden automatisch aktualisiert und Cronjobs neu konfiguriert.
