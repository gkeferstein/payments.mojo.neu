# Backup-Implementierung: 2h lokal + täglich S3

## 📋 Übersicht

**Strategie:**
- ✅ **Alle 2 Stunden:** Lokale Backups (Retention: 2 Tage)
- ✅ **Täglich 02:00 UTC:** S3-Backup mit Heartbeat (Retention: 30 Tage)

---

## 🔧 Konfiguration

### Environment Variables

```bash
# .env Datei auf dem Production-Server

# Database (erforderlich)
DB_HOST=payments-db-prod
DB_PORT=5432
DB_NAME=payments
DB_USER=payments_user
DB_PASSWORD=your-production-password

# Backup-Verzeichnis
BACKUP_DIR=./backups

# Retention (für S3-Backups)
BACKUP_RETENTION_DAYS=30

# S3-Konfiguration (für tägliche Backups)
S3_BUCKET=payments-mojo-backups-prod-eu-central-1
AWS_ACCESS_KEY_ID=your-aws-access-key
AWS_SECRET_ACCESS_KEY=your-aws-secret-key
AWS_REGION=eu-central-1

# Heartbeat (optional, aber empfohlen)
HEARTBEAT_URL=https://uptime.betterstack.com/api/v1/heartbeat/YOUR_TOKEN
```

---

## 📊 Backup-Frequenz Details

### Lokale Backups (Alle 2 Stunden)

**Cronjob:**
```bash
0 */2 * * * /path/to/payments.mojo/scripts/backup-local-2h.sh
```

**Eigenschaften:**
- ⏱️ **Frequenz:** Alle 2 Stunden (00:00, 02:00, 04:00, ..., 22:00)
- 💾 **Speicherort:** Lokal (`./backups/`)
- 🔄 **Retention:** 2 Tage (automatische Bereinigung)
- 📦 **Anzahl:** ~48 Backups gleichzeitig (12 pro Tag × 2 Tage)
- ⚡ **Geschwindigkeit:** Schnell (kein Upload)
- 💰 **Kosten:** Keine (außer lokaler Disk Space)

**Vorteile:**
- Sehr kurzer RPO (max. 2 Stunden)
- Schnelle lokale Wiederherstellung
- Keine Upload-Latenz

### S3-Backups (Täglich)

**Cronjob:**
```bash
0 2 * * * /path/to/payments.mojo/scripts/backup-s3-daily.sh
```

**Eigenschaften:**
- ⏱️ **Frequenz:** Täglich um 02:00 UTC
- 💾 **Speicherort:** Lokal + S3
- 🔄 **Retention:** 30 Tage (S3), 2 Tage (lokal)
- 📦 **Anzahl:** 30 Backups auf S3
- 📡 **Heartbeat:** Automatisch nach erfolgreichem S3-Upload
- 💰 **Kosten:** ~1-2€/Monat (bei 1-10 GB DB)

**Vorteile:**
- Offsite-Disaster-Recovery
- Heartbeat-Monitoring
- Compliance-konform (DSGVO, etc.)

---

## 🚀 Setup

### Automatisch (via Production Pipeline)

Die Production-Deployment-Pipeline richtet automatisch ein:
- ✅ Backup-Scripts werden hochgeladen
- ✅ Cronjobs werden konfiguriert
- ✅ `.env` Datei wird mit DB-Variablen erstellt

**Nach dem Deployment:**
- Manuell S3-Credentials in `.env` hinzufügen (siehe unten)

### Manuell

#### 1. Scripts ausführbar machen

```bash
chmod +x scripts/backup-local-2h.sh
chmod +x scripts/backup-s3-daily.sh
chmod +x scripts/backup.sh
chmod +x scripts/setup-cron.sh
```

#### 2. Cronjobs einrichten

```bash
# Automatisches Setup (empfohlen)
./scripts/setup-cron.sh
```

**Manuelle Einrichtung:**
```bash
# Crontab öffnen
crontab -e

# Folgende Zeilen hinzufügen:
0 */2 * * * /path/to/payments.mojo/scripts/backup-local-2h.sh >> /path/to/payments.mojo/backups/cron.log 2>&1
0 2 * * * /path/to/payments.mojo/scripts/backup-s3-daily.sh >> /path/to/payments.mojo/backups/cron.log 2>&1
```

#### 3. S3-Credentials hinzufügen

**Nach dem ersten Deployment:**

```bash
# .env Datei bearbeiten
nano .env

# Folgende Zeilen hinzufügen:
S3_BUCKET=payments-mojo-backups-prod-eu-central-1
AWS_ACCESS_KEY_ID=your-aws-access-key
AWS_SECRET_ACCESS_KEY=your-aws-secret-key
AWS_REGION=eu-central-1
HEARTBEAT_URL=https://uptime.betterstack.com/api/v1/heartbeat/YOUR_TOKEN
```

#### 4. Ersten Backup testen

```bash
# Lokalen Backup testen
./scripts/backup-local-2h.sh

# S3-Backup testen
./scripts/backup-s3-daily.sh
```

---

## 🔍 Unterschied zu auth.mojo

**payments.mojo verwendet:**
- `DB_HOST`, `DB_USER`, `DB_PASSWORD` statt `DATABASE_URL`
- Docker-Container für Datenbank (`payments-db-prod`)
- Backup-Script unterstützt beide: Docker exec und direkte Verbindung

**Funktionsweise:**
- Wenn `DB_HOST` ein laufender Docker-Container ist → Backup via `docker exec`
- Sonst → Direkte PostgreSQL-Verbindung

---

## 📈 Disk Space Berechnung

### Beispiel: 1 GB Datenbank

**Lokale Backups (2 Tage Retention):**
```
Backup-Größe:    ~300 MB (komprimiert)
Pro Tag:         12 Backups × 300 MB = 3.6 GB
Bei 2 Tagen:     3.6 GB × 2 = 7.2 GB
```

**Empfehlung:** Mindestens 10 GB freier Disk Space für Backups

### Beispiel: 10 GB Datenbank

**Lokale Backups (2 Tage Retention):**
```
Backup-Größe:    ~3 GB (komprimiert)
Pro Tag:         12 Backups × 3 GB = 36 GB
Bei 2 Tagen:     36 GB × 2 = 72 GB
```

**Empfehlung:** Mindestens 100 GB freier Disk Space für Backups

---

## 🔍 Monitoring

### Logs prüfen

```bash
# Alle Logs
tail -f backups/backup.log

# Cronjob-Logs
tail -f backups/cron.log

# Letzte Backups
ls -lht backups/*.sql.gz | head -10
```

### Heartbeat Status

**Better Stack Uptime:**
- Dashboard: https://uptime.betterstack.com
- Status: Grüner Punkt = Backup erfolgreich

**Cronitor:**
- Dashboard: https://cronitor.io
- Status: "Success" = Backup erfolgreich

### Backup-Status prüfen

```bash
# Letztes Backup prüfen
ls -lh backups/payments_mojo_backup_*.sql.gz | tail -1

# Backup-Größe prüfen
du -sh backups/

# Anzahl Backups
ls -1 backups/*.sql.gz | wc -l
```

---

## ✅ Vorteile dieser Strategie

### 1. Optimaler RPO
- **Lokal:** Max. 2 Stunden Datenverlust
- **Disaster Recovery:** Max. 24 Stunden Datenverlust

### 2. Kostenoptimiert
- Lokale Backups: Kostenlos (außer Disk Space)
- S3-Backups: ~1-2€/Monat (bei 1-10 GB DB)

### 3. Monitoring
- Heartbeat bei jedem erfolgreichen S3-Backup
- Automatische Alerts wenn Backups ausbleiben

### 4. Disk Space
- Nur 2 Tage lokale Retention
- Überschaubare Disk-Space-Nutzung

---

## 🛠️ Troubleshooting

### Problem: Lokale Backups zu groß

**Lösung:**
- DB-Größe prüfen: `docker exec payments-db-prod psql -U payments_user -d payments -c "SELECT pg_size_pretty(pg_database_size('payments'));"`
- Retention anpassen (aber mindestens 1 Tag für kurzfristige Recovery)

### Problem: S3-Upload schlägt fehl

**Prüfen:**
```bash
# AWS CLI installiert?
aws --version

# Credentials korrekt?
echo $AWS_ACCESS_KEY_ID
echo $S3_BUCKET

# S3-Zugriff testen
aws s3 ls s3://$S3_BUCKET/
```

### Problem: Database Container nicht gefunden

**Prüfen:**
```bash
# Container läuft?
docker ps | grep payments-db-prod

# Container starten falls nötig
docker start payments-db-prod

# Oder direkte Verbindung nutzen (DB_HOST=hostname statt Container-Name)
```

### Problem: Heartbeat wird nicht gesendet

**Prüfen:**
```bash
# Heartbeat URL gesetzt?
echo $HEARTBEAT_URL

# Manuell testen
curl -X POST "$HEARTBEAT_URL"

# Script-Logs prüfen
grep -i heartbeat backups/backup.log
```

---

## 📋 Checkliste

### Vor Production

- [ ] Environment Variables in `.env` gesetzt
- [ ] S3-Credentials in `.env` hinzugefügt (nach erstem Deployment)
- [ ] Cronjobs eingerichtet (`./scripts/setup-cron.sh`)
- [ ] Erster lokaler Backup erfolgreich
- [ ] Erster S3-Backup erfolgreich
- [ ] Heartbeat funktioniert (wenn konfiguriert)
- [ ] Disk Space ausreichend (mindestens 2× täglicher Backup-Size)
- [ ] Logs werden geschrieben (`backups/backup.log`, `backups/cron.log`)
- [ ] Monitoring-Dashboard eingerichtet

### Regelmäßig

- [ ] Backup-Logs prüfen (wöchentlich)
- [ ] Disk Space prüfen (wöchentlich)
- [ ] S3-Backups verifizieren (monatlich)
- [ ] Restore-Test durchführen (vierteljährlich)

---

## 🔐 Sicherheit

### S3-Bucket Konfiguration

```
☑️ Sichtbarkeit: PRIVAT
☑️ Block Public Access: ALLE 4 aktiviert
☑️ Encryption: AES-256 aktiviert
☑️ Object Locking: COMPLIANCE Mode (30 Tage)
☑️ Versioning: Aktiviert
```

### Access Keys

- **Minimale Permissions:** Nur `s3:PutObject` und `s3:GetObject`
- **Separater IAM User:** Nur für Backups
- **Regelmäßige Rotation:** Alle 90 Tage (empfohlen)

---

## 💡 Best Practices

1. **Backup vor Migrationen:** Immer manuell vor DB-Migrationen
2. **Monitoring aktivieren:** Heartbeat-URL setzen
3. **Disk Space überwachen:** Regelmäßig prüfen
4. **Restore-Tests:** Vierteljährlich testen
5. **Dokumentation aktuell halten:** Restore-Prozedur dokumentiert

---

## 📚 Weitere Ressourcen

- [Backup-Strategie](./BACKUP_STRATEGY.md) - Falls vorhanden
- [S3 Bucket-Strategie](../auth.mojo/docs/S3_BUCKET_STRATEGY.md)
- [Object Locking](../auth.mojo/docs/OBJECT_LOCKING_STRATEGY.md)
