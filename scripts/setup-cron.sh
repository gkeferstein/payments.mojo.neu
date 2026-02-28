#!/bin/bash
# Setup Cron Jobs für automatische Backups
#
# Dieses Skript richtet zwei Cron-Jobs ein:
#   1. Alle 2 Stunden: Lokale Backups (Retention: 2 Tage)
#   2. Täglich um 2:00: S3-Backups mit Heartbeat (Retention: 30 Tage)
#
# Es sollte nach dem Deployment ausgeführt werden.
#
# Usage:
#   ./scripts/setup-cron.sh              # Interaktiv
#   ./scripts/setup-cron.sh --non-interactive  # Automatisch (für Pipelines)

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
LOCAL_2H_SCRIPT="$PROJECT_DIR/scripts/backup-local-2h.sh"
S3_DAILY_SCRIPT="$PROJECT_DIR/scripts/backup-s3-daily.sh"

# Prüfe ob Cron-Skripte existieren
if [ ! -f "$LOCAL_2H_SCRIPT" ]; then
    echo "❌ backup-local-2h.sh nicht gefunden: $LOCAL_2H_SCRIPT"
    exit 1
fi

if [ ! -f "$S3_DAILY_SCRIPT" ]; then
    echo "❌ backup-s3-daily.sh nicht gefunden: $S3_DAILY_SCRIPT"
    exit 1
fi

# Stelle sicher, dass die Skripte ausführbar sind
chmod +x "$LOCAL_2H_SCRIPT"
chmod +x "$S3_DAILY_SCRIPT"

# Erstelle backups-Verzeichnis falls nicht vorhanden
mkdir -p "$PROJECT_DIR/backups"

# Cron-Job Einträge
LOCAL_2H_CRON="0 */2 * * * $LOCAL_2H_SCRIPT >> $PROJECT_DIR/backups/cron.log 2>&1"
S3_DAILY_CRON="0 2 * * * $S3_DAILY_SCRIPT >> $PROJECT_DIR/backups/cron.log 2>&1"

# Hole aktuelle Crontab
CURRENT_CRON=$(crontab -l 2>/dev/null || echo "")

# Prüfe ob Cron-Jobs bereits existieren
LOCAL_EXISTS=false
S3_EXISTS=false

if echo "$CURRENT_CRON" | grep -q "$LOCAL_2H_SCRIPT"; then
    LOCAL_EXISTS=true
fi

if echo "$CURRENT_CRON" | grep -q "$S3_DAILY_SCRIPT"; then
    S3_EXISTS=true
fi

# Prüfe auch auf alte Script-Namen für Kompatibilität
OLD_BACKUP_SCRIPT="$PROJECT_DIR/scripts/backup-database.sh"

OLD_EXISTS=false
if echo "$CURRENT_CRON" | grep -q "$OLD_BACKUP_SCRIPT"; then
    OLD_EXISTS=true
fi

if [ "$LOCAL_EXISTS" = true ] || [ "$S3_EXISTS" = true ] || [ "$OLD_EXISTS" = true ]; then
    echo "⚠️  Ein oder mehrere Backup-Cron-Jobs existieren bereits:"
    if [ "$LOCAL_EXISTS" = true ]; then
        echo "   📅 Alle 2h lokaler Backup:"
        echo "$CURRENT_CRON" | grep "$LOCAL_2H_SCRIPT" | sed 's/^/      /'
    fi
    if [ "$S3_EXISTS" = true ]; then
        echo "   📅 Täglicher S3-Backup:"
        echo "$CURRENT_CRON" | grep "$S3_DAILY_SCRIPT" | sed 's/^/      /'
    fi
    if [ "$OLD_EXISTS" = true ]; then
        echo "   📅 Alter Backup-Job (wird ersetzt):"
        echo "$CURRENT_CRON" | grep "$OLD_BACKUP_SCRIPT" | sed 's/^/      /'
    fi
    
    # Non-interactive mode: Auto-replace if flag is set
    if [[ "$*" == *"--non-interactive"* ]]; then
        REPLACE="yes"
        echo "   🔄 Non-interactive mode: Automatically replacing existing cronjobs"
    else
        echo ""
        read -p "Möchtest du die bestehenden Einträge ersetzen? (yes/no): " REPLACE
    fi
    
    if [ "$REPLACE" = "yes" ]; then
        # Entferne alte Einträge (neue und alte)
        NEW_CRON=$(echo "$CURRENT_CRON" | grep -v "$LOCAL_2H_SCRIPT" | grep -v "$S3_DAILY_SCRIPT" | grep -v "$OLD_BACKUP_SCRIPT" | grep -v "^$")
        echo "$NEW_CRON" | crontab -
        echo "✅ Alte Backup-Cron-Jobs entfernt"
    else
        echo "❌ Abgebrochen"
        exit 0
    fi
fi

# Füge neue Cron-Jobs hinzu
(crontab -l 2>/dev/null | grep -v "$LOCAL_2H_SCRIPT" | grep -v "$S3_DAILY_SCRIPT" | grep -v "$OLD_BACKUP_SCRIPT" | grep -v "^$"; echo "$LOCAL_2H_CRON"; echo "$S3_DAILY_CRON") | crontab -

echo ""
echo "✅ Backup-Cron-Jobs eingerichtet:"
echo "   📅 Alle 2 Stunden (lokal): $LOCAL_2H_CRON"
echo "   📅 Täglich 02:00 (S3 + Heartbeat): $S3_DAILY_CRON"

echo ""
echo "📋 Alle Backup-bezogenen Cron-Jobs:"
crontab -l | grep -E "(backup|payments)" || echo "   (keine gefunden)"

echo ""
echo "✅ Setup abgeschlossen!"
echo "   📍 Lokale Backups: Alle 2 Stunden (Retention: 2 Tage)"
echo "   📍 S3-Backups: Täglich um 02:00 (Retention: 30 Tage, mit Heartbeat)"
echo "   📍 Logs: $PROJECT_DIR/backups/cron.log"
echo ""
echo "💡 Tipp: Setze HEARTBEAT_URL in .env für Backup-Monitoring"
