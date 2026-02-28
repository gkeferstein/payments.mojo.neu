# Backup-Strategie für Order Hub

## Übersicht

Diese Dokumentation beschreibt die Backup-Strategie für das Order Hub System, um Datenverlust zu vermeiden und schnelle Wiederherstellung zu ermöglichen.

## Backup-Anforderungen

- **Frequenz**: Täglich automatische Backups
- **Retention**: 30 Tage
- **Format**: PostgreSQL `pg_dump` (SQL-Format)
- **Speicherort**: Lokal + Offsite (S3/Cloud-Storage empfohlen)
- **Verschlüsselung**: Backups sollten verschlüsselt sein

## Automatische Backups

### Docker-basiertes Backup-Script

Das Backup-Script `scripts/backup-database.sh` führt tägliche Backups durch:

```bash
#!/bin/bash
# Automatisches PostgreSQL-Backup für Order Hub

# Konfiguration
BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"
DB_NAME="${DB_NAME:-order_hub}"
DB_USER="${DB_USER:-order_hub_user}"
DB_HOST="${DB_HOST:-order-hub-db}"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="${BACKUP_DIR}/order_hub_backup_${TIMESTAMP}.sql"

# Erstelle Backup-Verzeichnis
mkdir -p "$BACKUP_DIR"

# Führe Backup durch
echo "Starting backup: $BACKUP_FILE"
docker exec order-hub-db pg_dump -U "$DB_USER" -d "$DB_NAME" > "$BACKUP_FILE"

if [ $? -eq 0 ]; then
    echo "✅ Backup successful: $BACKUP_FILE"
    
    # Komprimiere Backup
    gzip "$BACKUP_FILE"
    echo "✅ Backup compressed: ${BACKUP_FILE}.gz"
    
    # Lösche alte Backups (älter als RETENTION_DAYS)
    find "$BACKUP_DIR" -name "order_hub_backup_*.sql.gz" -type f -mtime +$RETENTION_DAYS -delete
    echo "✅ Old backups cleaned (retention: $RETENTION_DAYS days)"
else
    echo "❌ Backup failed!"
    exit 1
fi
```

### Cronjob einrichten

**Empfohlen**: Verwende das Setup-Script für einfache Einrichtung:

```bash
# Automatisches Setup des Cronjobs
./scripts/setup-backup-cronjob.sh
```

Das Script:
- Prüft ob Cronjob bereits existiert
- Erstellt Log-Verzeichnis falls nötig
- Fügt Cronjob hinzu (täglich um 2:00 Uhr)
- Zeigt aktuelle Crontab

**Manuell einrichten:**

```bash
# Crontab-Eintrag
0 2 * * * /root/projects/payments.mojo/scripts/backup-database.sh >> /var/log/order-hub-backup.log 2>&1
```

### Docker Compose Integration

Optional: Backup-Container als Service in `docker-compose.yml`:

```yaml
backup:
  image: postgres:15-alpine
  container_name: order-hub-backup
  volumes:
    - ./backups:/backups
    - ./scripts:/scripts
  environment:
    - DB_HOST=order-hub-db
    - DB_NAME=order_hub
    - DB_USER=order_hub_user
    - DB_PASSWORD=${DB_PASSWORD}
  command: >
    sh -c "
      while true; do
        sleep 86400
        /scripts/backup-database.sh
      done
    "
  depends_on:
    - postgres
  networks:
    - order-hub-network
```

## Manuelle Backups

### Einzelnes Backup erstellen

```bash
# Backup erstellen
docker exec order-hub-db pg_dump -U order_hub_user -d order_hub > backup_$(date +%Y%m%d_%H%M%S).sql

# Komprimiertes Backup
docker exec order-hub-db pg_dump -U order_hub_user -d order_hub | gzip > backup_$(date +%Y%m%d_%H%M%S).sql.gz
```

### Backup-Verzeichnis prüfen

```bash
ls -lh backups/
```

## Restore-Prozedur

### Vollständiger Restore

**WICHTIG**: Vor dem Restore sollte ein aktuelles Backup erstellt werden!

```bash
# 1. Stoppe Backend-Service (optional, aber empfohlen)
docker-compose stop backend

# 2. Stelle Datenbank wieder her
# Für unkomprimierte Backups:
docker exec -i order-hub-db psql -U order_hub_user -d order_hub < backups/order_hub_backup_YYYYMMDD_HHMMSS.sql

# Für komprimierte Backups:
gunzip -c backups/order_hub_backup_YYYYMMDD_HHMMSS.sql.gz | docker exec -i order-hub-db psql -U order_hub_user -d order_hub

# 3. Starte Backend-Service wieder
docker-compose start backend

# 4. Prüfe Health-Check
curl http://localhost:3000/health
```

### Restore in neue Datenbank (Test)

```bash
# Erstelle neue Datenbank
docker exec order-hub-db psql -U order_hub_user -c "CREATE DATABASE order_hub_restore_test;"

# Stelle Backup wieder her
gunzip -c backups/order_hub_backup_YYYYMMDD_HHMMSS.sql.gz | docker exec -i order-hub-db psql -U order_hub_user -d order_hub_restore_test
```

## Offsite-Backups

### S3-Upload (empfohlen)

Erweitere das Backup-Script um S3-Upload:

```bash
# S3-Upload nach Backup
if [ -n "$AWS_S3_BUCKET" ]; then
    aws s3 cp "${BACKUP_FILE}.gz" "s3://${AWS_S3_BUCKET}/backups/order-hub/"
    echo "✅ Backup uploaded to S3"
fi
```

### Alternative: rsync zu Remote-Server

```bash
# rsync zu Remote-Server
rsync -avz backups/ user@remote-server:/backups/order-hub/
```

## Backup-Validierung

### Backup-Integrität prüfen

```bash
# Prüfe ob Backup-Datei gültig ist
gunzip -t backups/order_hub_backup_YYYYMMDD_HHMMSS.sql.gz

# Prüfe Backup-Größe (sollte > 0 sein)
ls -lh backups/order_hub_backup_YYYYMMDD_HHMMSS.sql.gz
```

### Regelmäßige Restore-Tests

**Empfohlen**: Monatlich einen Restore-Test durchführen:

1. Erstelle Test-Datenbank
2. Stelle neuestes Backup wieder her
3. Prüfe Datenintegrität
4. Dokumentiere Ergebnis

## Monitoring

### Backup-Status überwachen

**Automatisches Monitoring:**

```bash
# Manuell prüfen
./scripts/monitor-backups.sh

# Automatisch via Cronjob (empfohlen: stündlich)
0 * * * * /root/projects/payments.mojo/scripts/monitor-backups.sh
```

Das Monitoring-Script:
- Prüft ob Backups regelmäßig erstellt werden
- Sendet Alert wenn letztes Backup älter als 25 Stunden ist
- Sendet Heartbeat an Better Stack Uptime
- Sendet Email-Alerts (wenn konfiguriert)

**Konfiguration:**

```bash
# In .env oder Environment-Variablen
MAX_BACKUP_AGE_HOURS=25  # Max. Alter in Stunden
ALERT_EMAIL=admin@example.com  # Email für Alerts (optional)
BETTER_STACK_HEARTBEAT_URL=https://uptime.betterstack.com/api/v1/heartbeat/...  # Optional
```

**Manuelle Überprüfung:**

```bash
# Prüfe letztes Backup
ls -lt backups/ | head -5

# Prüfe Backup-Logs
tail -f /var/log/order-hub-backup.log

# Prüfe Backup-Statistik
./scripts/monitor-backups.sh
```

### Heartbeat zu Better Stack Uptime

Nach jedem erfolgreichen Backup wird automatisch ein Heartbeat an Better Stack Uptime gesendet:
- **URL**: `https://uptime.betterstack.com/api/v1/heartbeat/ykaDKnWtQkoDKcuLEytn3J7h`
- **Methode**: POST
- **Zeitpunkt**: Nach erfolgreichem Backup
- **Fehlerbehandlung**: Heartbeat-Fehler lassen das Backup nicht fehlschlagen

Dies ermöglicht:
- Automatische Überwachung der Backup-Frequenz
- Alerts wenn Backups ausbleiben
- Dashboard-Visualisierung der Backup-Status

### Alerting

Bei fehlgeschlagenen Backups sollte ein Alert gesendet werden:
- Email-Benachrichtigung
- Slack-Notification
- Monitoring-System (z.B. Uptime-Kuma, Better Stack)

## Best Practices

1. **Backup vor Migrationen**: Immer Backup vor DB-Migrationen
2. **Verschlüsselung**: Backups verschlüsseln (besonders für Offsite)
3. **Test-Restores**: Regelmäßig Restore-Tests durchführen
4. **Monitoring**: Backup-Status überwachen
5. **Dokumentation**: Restore-Prozedur dokumentiert halten
6. **3-2-1-Regel**: 3 Kopien, 2 verschiedene Medien, 1 Offsite

## Troubleshooting

### Problem: Backup schlägt fehl

**Lösung**:
1. Prüfe DB-Container läuft: `docker ps | grep order-hub-db`
2. Prüfe DB-Verbindung: `docker exec order-hub-db pg_isready`
3. Prüfe Logs: `docker logs order-hub-db`
4. Prüfe Disk-Space: `df -h`

### Problem: Restore schlägt fehl

**Lösung**:
1. Prüfe Backup-Datei ist nicht korrupt: `gunzip -t backup.sql.gz`
2. Prüfe DB-User hat Rechte: `docker exec order-hub-db psql -U order_hub_user -l`
3. Prüfe Datenbank existiert: `docker exec order-hub-db psql -U order_hub_user -l | grep order_hub`

## Checkliste

- [ ] Backup-Script erstellt (`scripts/backup-database.sh`)
- [ ] Backup-Verzeichnis erstellt (`backups/`)
- [ ] Cronjob eingerichtet (`./scripts/setup-backup-cronjob.sh`)
- [ ] Erste Backup erfolgreich
- [ ] Restore-Test durchgeführt
- [ ] GPG-Verschlüsselung konfiguriert (optional, aber empfohlen)
- [ ] S3-Upload konfiguriert (optional, aber empfohlen)
- [ ] Backup-Monitoring eingerichtet (`./scripts/monitor-backups.sh`)
- [ ] Monitoring-Cronjob eingerichtet (stündlich)
- [ ] Alerting konfiguriert (Email/Better Stack)
- [ ] Dokumentation aktualisiert

---

**Letzte Aktualisierung**: $(date)
**Verantwortlich**: DevOps Team


