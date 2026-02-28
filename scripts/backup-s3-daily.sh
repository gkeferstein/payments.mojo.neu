#!/bin/bash
# Daily S3 backup script with heartbeat
# 
# This runs daily at 2 AM and creates a backup with S3 upload + heartbeat
# Used for offsite disaster recovery with monitoring
#
# Retention: Follows BACKUP_RETENTION_DAYS (default: 30 days for S3)
#
# Add to crontab:
#   0 2 * * * /path/to/payments.mojo.backend/scripts/backup-s3-daily.sh

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR/.."

# Load environment variables if .env exists
if [ -f .env ]; then
    export $(cat .env | grep -v '^#' | xargs)
fi

# Run backup script with S3 upload (heartbeat will be sent automatically if HEARTBEAT_URL is set)
bash scripts/backup.sh --scheduled
