#!/bin/bash
# Restore-Script für payments.mojo
# 
# Verwendung:
#   ./scripts/restore-database.sh [backup-file]

set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/root/backups/payments-service}"
DB_NAME="${DB_NAME:-order_hub}"
DB_USER="${DB_USER:-order_hub_user}"
DB_HOST="${DB_HOST:-order-hub-db}"

# Farben
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

log_info() {
    echo -e "${BLUE}ℹ${NC} $1"
}

log_success() {
    echo -e "${GREEN}✓${NC} $1"
}

log_error() {
    echo -e "${RED}✗${NC} $1" >&2
}

log_warn() {
    echo -e "${YELLOW}⚠${NC} $1"
}

# Prüfe ob Backup-Verzeichnis existiert
if [ ! -d "$BACKUP_DIR" ]; then
    log_error "Backup-Verzeichnis nicht gefunden: $BACKUP_DIR"
    exit 1
fi

# Wenn kein Backup-File angegeben, zeige Liste
if [ $# -eq 0 ]; then
    log_info "Verfügbare Backups:"
    BACKUPS=$(find "$BACKUP_DIR" -name "order_hub_backup_*.sql.gz" -type f ! -name "*.sha256" | sort -r | head -10)
    
    if [ -z "$BACKUPS" ]; then
        log_error "Keine Backups gefunden in $BACKUP_DIR"
        exit 1
    fi
    
    COUNT=1
    echo ""
    echo "$BACKUPS" | while read -r backup; do
        SIZE=$(du -h "$backup" | cut -f1)
        DATE=$(basename "$backup" | sed 's/order_hub_backup_\([0-9]\{8\}\)_\([0-9]\{6\}\)\.sql\.gz/\1 \2/' | sed 's/_/ /')
        echo "  [$COUNT] $(basename "$backup") - $SIZE - $DATE"
        COUNT=$((COUNT + 1))
    done
    
    echo ""
    read -p "Wähle Backup-Nummer (1-10): " SELECTION
    
    SELECTED_BACKUP=$(echo "$BACKUPS" | sed -n "${SELECTION}p")
    if [ -z "$SELECTED_BACKUP" ]; then
        log_error "Ungültige Auswahl"
        exit 1
    fi
    BACKUP_FILE="$SELECTED_BACKUP"
else
    BACKUP_FILE="$1"
fi

# Prüfe ob Backup-File existiert
if [ ! -f "$BACKUP_FILE" ]; then
    log_error "Backup-Datei nicht gefunden: $BACKUP_FILE"
    exit 1
fi

# Erstelle Vor-Backup
log_info "Erstelle Vor-Backup der aktuellen Datenbank..."
if [ -f "$(dirname "$0")/backup-database.sh" ]; then
    "$(dirname "$0")/backup-database.sh" || log_warn "Vor-Backup fehlgeschlagen, fahre trotzdem fort..."
fi

# Dekomprimiere Backup
log_info "Dekomprimiere Backup..."
RESTORE_FILE="${BACKUP_FILE%.gz}"
gunzip -c "$BACKUP_FILE" > "$RESTORE_FILE" || {
    log_error "Dekompression fehlgeschlagen"
    exit 1
}

# Entschlüssele falls GPG-verschlüsselt
if [[ "$RESTORE_FILE" == *.gpg ]]; then
    log_info "Entschlüssele Backup..."
    DECRYPTED_FILE="${RESTORE_FILE%.gpg}"
    if command -v gpg >/dev/null 2>&1; then
        gpg --decrypt "$RESTORE_FILE" > "$DECRYPTED_FILE" || {
            log_error "Entschlüsselung fehlgeschlagen"
            exit 1
        }
        RESTORE_FILE="$DECRYPTED_FILE"
    else
        log_error "GPG nicht gefunden"
        exit 1
    fi
fi

# Bestätigung
log_warn "ACHTUNG: Dies wird die aktuelle Datenbank überschreiben!"
read -p "Fortfahren? (yes/no): " CONFIRM
if [ "$CONFIRM" != "yes" ]; then
    log_info "Abgebrochen"
    exit 0
fi

# Prüfe ob Container läuft
if ! docker ps | grep -q "$DB_HOST"; then
    log_error "Database container '$DB_HOST' is not running!"
    exit 1
fi

# Restore
log_info "Stelle Datenbank wieder her..."
docker exec -i "$DB_HOST" psql -U "$DB_USER" -d "$DB_NAME" < "$RESTORE_FILE" || {
    log_error "Restore fehlgeschlagen"
    exit 1
}

# Aufräumen
rm -f "$RESTORE_FILE"

log_success "Restore abgeschlossen!"
