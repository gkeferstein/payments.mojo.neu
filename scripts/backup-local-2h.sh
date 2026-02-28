#!/bin/bash
# Local backup script - Every 2 hours
# 
# This runs every 2 hours and creates a local backup only (no S3 upload)
# Used for fast local backups with 2-hour RPO
#
# Retention: Backups older than 2 days are automatically deleted
#
# Add to crontab:
#   0 */2 * * * /path/to/payments.mojo.backend/scripts/backup-local-2h.sh

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR/.."

# Load environment variables if .env exists
if [ -f .env ]; then
    export $(cat .env | grep -v '^#' | xargs)
fi

# Override retention to 2 days for local backups
export BACKUP_RETENTION_DAYS=2

# Run backup script with --local-only flag
bash scripts/backup.sh --scheduled --local-only
