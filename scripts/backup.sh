#!/bin/bash
# Database Backup Script for payments.mojo.backend
#
# Usage:
#   ./scripts/backup.sh                    # Manual backup (local + S3 if configured)
#   ./scripts/backup.sh --scheduled        # Scheduled backup (no rotation, local + S3 if configured)
#   ./scripts/backup.sh --local-only       # Local backup only (no S3 upload)
#   ./scripts/backup.sh --s3-only          # Force S3 upload (even if not in env)
#
# Environment Variables:
#   DB_HOST               - PostgreSQL host (default: payments-db-prod)
#   DB_PORT               - PostgreSQL port (default: 5432)
#   DB_NAME               - Database name (default: payments)
#   DB_USER               - Database user (default: payments_user)
#   DB_PASSWORD           - Database password (required)
#   BACKUP_DIR            - Backup directory (default: ./backups)
#   BACKUP_RETENTION_DAYS - Days to keep backups (default: 30)
#   S3_BUCKET             - Optional: S3 bucket for backups
#   AWS_ACCESS_KEY_ID     - Optional: AWS credentials
#   AWS_SECRET_ACCESS_KEY - Optional: AWS credentials
#   AWS_REGION            - Optional: AWS region (default: eu-central-1)
#   HEARTBEAT_URL         - Optional: Heartbeat URL (sent after successful S3 upload)

set -e

# Configuration
BACKUP_DIR="${BACKUP_DIR:-./backups}"
BACKUP_RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"
DB_HOST="${DB_HOST:-payments-db-prod}"
DB_PORT="${DB_PORT:-5432}"
DB_NAME="${DB_NAME:-payments}"
DB_USER="${DB_USER:-payments_user}"
AWS_REGION="${AWS_REGION:-eu-central-1}"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="${BACKUP_DIR}/payments_mojo_backup_${TIMESTAMP}.sql.gz"
LOG_FILE="${BACKUP_DIR}/backup.log"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Logging function
log() {
    echo "[$(date +'%Y-%m-%d %H:%M:%S')] $1" | tee -a "$LOG_FILE"
}

error() {
    echo -e "${RED}[ERROR]${NC} $1" | tee -a "$LOG_FILE"
    exit 1
}

success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1" | tee -a "$LOG_FILE"
}

warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1" | tee -a "$LOG_FILE"
}

# Check if DB_PASSWORD is set
if [ -z "$DB_PASSWORD" ]; then
    error "DB_PASSWORD environment variable is not set"
fi

# Create backup directory if it doesn't exist
mkdir -p "$BACKUP_DIR"

log "Starting database backup..."
log "Database: $DB_NAME, User: $DB_USER, Host: $DB_HOST:$DB_PORT"

# Check if database is accessible via Docker container or direct connection
USE_DOCKER=false
if docker ps --format "{{.Names}}" | grep -q "^${DB_HOST}$"; then
    USE_DOCKER=true
    log "Using Docker container: $DB_HOST"
else
    log "Using direct PostgreSQL connection"
fi

# Set PGPASSWORD for pg_dump
export PGPASSWORD="$DB_PASSWORD"

# Perform backup
if [ "$USE_DOCKER" = true ]; then
    # Backup via Docker container
    log "Creating backup via Docker container..."
    if docker exec "$DB_HOST" pg_dump -U "$DB_USER" -d "$DB_NAME" \
        --no-owner \
        --no-acl \
        --clean \
        --if-exists \
        | gzip > "$BACKUP_FILE"; then
        success "Backup created: $BACKUP_FILE"
    else
        error "Backup failed"
    fi
else
    # Backup via direct connection
    log "Creating backup via direct connection..."
    if pg_dump -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" \
        --no-owner \
        --no-acl \
        --clean \
        --if-exists \
        | gzip > "$BACKUP_FILE"; then
        success "Backup created: $BACKUP_FILE"
    else
        error "Backup failed"
    fi
fi

# Get backup size
BACKUP_SIZE=$(du -h "$BACKUP_FILE" | cut -f1)
log "Backup size: $BACKUP_SIZE"

# Upload to S3 if configured (unless --local-only flag is set)
UPLOAD_TO_S3=false
if [[ "$*" == *"--s3-only"* ]]; then
    # Force S3 upload (must have credentials)
    if [ -z "$S3_BUCKET" ] || [ -z "$AWS_ACCESS_KEY_ID" ] || [ -z "$AWS_SECRET_ACCESS_KEY" ]; then
        warning "S3 credentials not configured, but --s3-only flag was used"
    else
        UPLOAD_TO_S3=true
    fi
elif [[ "$*" != *"--local-only"* ]] && [ -n "$S3_BUCKET" ] && [ -n "$AWS_ACCESS_KEY_ID" ] && [ -n "$AWS_SECRET_ACCESS_KEY" ]; then
    # Default behavior: Upload to S3 if credentials are configured
    UPLOAD_TO_S3=true
fi

if [ "$UPLOAD_TO_S3" = true ]; then
    log "Uploading backup to S3: s3://$S3_BUCKET/"
    
    if command -v aws &> /dev/null; then
        if aws s3 cp "$BACKUP_FILE" "s3://$S3_BUCKET/backups/" --region "$AWS_REGION" --quiet; then
            success "Backup uploaded to S3"
            
            # Send heartbeat after successful S3 upload
            if [ -n "$HEARTBEAT_URL" ]; then
                log "Sending heartbeat to monitoring service..."
                if command -v curl &> /dev/null; then
                    if curl -f -s -X POST "$HEARTBEAT_URL" > /dev/null 2>&1; then
                        success "Heartbeat sent successfully"
                    else
                        warning "Heartbeat failed, but backup was successful"
                    fi
                elif command -v wget &> /dev/null; then
                    if wget -q --post-data="" --method=POST "$HEARTBEAT_URL" -O /dev/null 2>&1; then
                        success "Heartbeat sent successfully"
                    else
                        warning "Heartbeat failed, but backup was successful"
                    fi
                else
                    warning "Neither curl nor wget found, skipping heartbeat"
                fi
            fi
        else
            warning "S3 upload failed, but local backup exists"
        fi
    else
        warning "AWS CLI not found, skipping S3 upload"
    fi
else
    log "Skipping S3 upload (--local-only flag or S3 not configured)"
fi

# Cleanup old backups (only if not scheduled run)
# Note: For scheduled runs, cleanup is handled by separate cleanup script
if [ "$1" != "--scheduled" ]; then
    log "Cleaning up backups older than $BACKUP_RETENTION_DAYS days..."
    
    find "$BACKUP_DIR" -name "payments_mojo_backup_*.sql.gz" -type f -mtime +$BACKUP_RETENTION_DAYS -delete
    
    success "Cleanup completed"
fi

# Always cleanup old backups for scheduled runs (respects BACKUP_RETENTION_DAYS)
if [ "$1" == "--scheduled" ]; then
    log "Cleaning up backups older than $BACKUP_RETENTION_DAYS days..."
    DELETED_COUNT=$(find "$BACKUP_DIR" -name "payments_mojo_backup_*.sql.gz" -type f -mtime +$BACKUP_RETENTION_DAYS -delete -print | wc -l)
    if [ "$DELETED_COUNT" -gt 0 ]; then
        log "Deleted $DELETED_COUNT old backup(s)"
    else
        log "No old backups to clean up"
    fi
fi

log "Backup process completed successfully"

# Unset PGPASSWORD
unset PGPASSWORD
