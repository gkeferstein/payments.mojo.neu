#!/bin/bash
# Automatisches PostgreSQL-Backup für Order Hub
# 
# Verwendung:
#   ./scripts/backup-database.sh
# 
# Environment-Variablen:
#   BACKUP_DIR: Backup-Verzeichnis (default: /root/backups/payments-service)
#   RETENTION_DAYS: Anzahl Tage für Retention (default: 30)
#   DB_NAME: Datenbank-Name (default: order_hub)
#   DB_USER: Datenbank-User (default: order_hub_user)
#   DB_HOST: Datenbank-Host (default: order-hub-db)
#   GPG_KEY_ID: GPG Key ID für Verschlüsselung (optional)
#   AWS_S3_BUCKET: S3 Bucket für Offsite-Backups (optional)

set -euo pipefail

# Konfiguration
BACKUP_DIR="${BACKUP_DIR:-/root/backups/payments-service}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"
DB_NAME="${DB_NAME:-order_hub}"
DB_USER="${DB_USER:-order_hub_user}"
DB_HOST="${DB_HOST:-order-hub-db}"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="${BACKUP_DIR}/order_hub_backup_${TIMESTAMP}.sql"

# Farben für Output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Log-Funktion
log() {
    echo -e "${GREEN}[$(date +'%Y-%m-%d %H:%M:%S')]${NC} $1"
}

error() {
    echo -e "${RED}[$(date +'%Y-%m-%d %H:%M:%S')] ERROR:${NC} $1" >&2
}

warn() {
    echo -e "${YELLOW}[$(date +'%Y-%m-%d %H:%M:%S')] WARN:${NC} $1"
}

# Prüfe ob Docker-Container läuft
if ! docker ps | grep -q "$DB_HOST"; then
    error "Database container '$DB_HOST' is not running!"
    exit 1
fi

# Erstelle Backup-Verzeichnis
mkdir -p "$BACKUP_DIR"

log "Starting backup: $BACKUP_FILE"
log "Database: $DB_NAME, User: $DB_USER, Host: $DB_HOST"

# Führe Backup durch
if docker exec "$DB_HOST" pg_dump -U "$DB_USER" -d "$DB_NAME" > "$BACKUP_FILE" 2>/dev/null; then
    # Prüfe ob Backup-Datei erstellt wurde und nicht leer ist
    if [ ! -f "$BACKUP_FILE" ] || [ ! -s "$BACKUP_FILE" ]; then
        error "Backup file is empty or was not created!"
        rm -f "$BACKUP_FILE"
        exit 1
    fi
    
    BACKUP_SIZE=$(du -h "$BACKUP_FILE" | cut -f1)
    log "✅ Backup successful: $BACKUP_FILE (Size: $BACKUP_SIZE)"
    
    # Komprimiere Backup
    log "Compressing backup..."
    if gzip "$BACKUP_FILE"; then
        COMPRESSED_FILE="${BACKUP_FILE}.gz"
        COMPRESSED_SIZE=$(du -h "$COMPRESSED_FILE" | cut -f1)
        log "✅ Backup compressed: $COMPRESSED_FILE (Size: $COMPRESSED_SIZE)"
    else
        error "Failed to compress backup!"
        exit 1
    fi
    
    # Verschlüsselung mit GPG (optional, wenn GPG_KEY_ID gesetzt)
    if [ -n "${GPG_KEY_ID:-}" ]; then
        log "Encrypting backup with GPG (key: $GPG_KEY_ID)..."
        if command -v gpg >/dev/null 2>&1; then
            if gpg --encrypt --recipient "$GPG_KEY_ID" "$COMPRESSED_FILE" 2>/dev/null; then
                # Lösche unverschlüsselte Datei
                rm -f "$COMPRESSED_FILE"
                COMPRESSED_FILE="${COMPRESSED_FILE}.gpg"
                ENCRYPTED_SIZE=$(du -h "$COMPRESSED_FILE" | cut -f1)
                log "✅ Backup encrypted: $COMPRESSED_FILE (Size: $ENCRYPTED_SIZE)"
            else
                warn "GPG encryption failed, keeping unencrypted backup"
            fi
        else
            warn "GPG not found, skipping encryption"
        fi
    fi
    
    # Lösche alte Backups (älter als RETENTION_DAYS)
    log "Cleaning old backups (retention: $RETENTION_DAYS days)..."
    DELETED_COUNT=$(find "$BACKUP_DIR" -name "order_hub_backup_*.sql.gz" -type f -mtime +$RETENTION_DAYS -delete -print | wc -l)
    if [ "$DELETED_COUNT" -gt 0 ]; then
        log "✅ Deleted $DELETED_COUNT old backup(s)"
    else
        log "✅ No old backups to delete"
    fi
    
    # Zeige Backup-Statistik
    TOTAL_BACKUPS=$(find "$BACKUP_DIR" -name "order_hub_backup_*.sql.gz*" -type f | wc -l)
    TOTAL_SIZE=$(du -sh "$BACKUP_DIR" | cut -f1)
    log "✅ Backup completed successfully!"
    log "   Total backups: $TOTAL_BACKUPS"
    log "   Total size: $TOTAL_SIZE"
    
    # S3-Upload (optional, wenn AWS_S3_BUCKET gesetzt)
    if [ -n "${AWS_S3_BUCKET:-}" ]; then
        log "Uploading backup to S3..."
        if command -v aws >/dev/null 2>&1; then
            S3_PATH="s3://${AWS_S3_BUCKET}/backups/payments-service/"
            if aws s3 cp "$COMPRESSED_FILE" "$S3_PATH" 2>/dev/null; then
                log "✅ Backup uploaded to S3: ${S3_PATH}$(basename "$COMPRESSED_FILE")"
            else
                warn "S3 upload failed (backup was successful locally)"
            fi
        else
            warn "AWS CLI not found, skipping S3 upload"
        fi
    fi
    
    # Send heartbeat to Better Stack Uptime (optional)
    if [ -n "${BETTER_STACK_HEARTBEAT_URL:-}" ]; then
        log "Sending heartbeat to Better Stack Uptime..."
        if command -v curl >/dev/null 2>&1; then
            HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$BETTER_STACK_HEARTBEAT_URL" --max-time 10)
            if [ "$HTTP_CODE" -eq 200 ] || [ "$HTTP_CODE" -eq 201 ]; then
                log "✅ Heartbeat sent successfully (HTTP $HTTP_CODE)"
            else
                warn "Heartbeat failed with HTTP code $HTTP_CODE (backup was successful)"
            fi
        elif command -v wget >/dev/null 2>&1; then
            HTTP_CODE=$(wget --spider --server-response "$BETTER_STACK_HEARTBEAT_URL" 2>&1 | grep -i "HTTP/" | tail -1 | awk '{print $2}')
            if [ "$HTTP_CODE" -eq 200 ] || [ "$HTTP_CODE" -eq 201 ]; then
                log "✅ Heartbeat sent successfully (HTTP $HTTP_CODE)"
            else
                warn "Heartbeat failed with HTTP code $HTTP_CODE (backup was successful)"
            fi
        else
            warn "Neither curl nor wget found. Cannot send heartbeat."
        fi
    fi
    
    exit 0
else
    error "Backup failed!"
    rm -f "$BACKUP_FILE"
    exit 1
fi


