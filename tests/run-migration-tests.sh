#!/bin/bash
# Migration Test Script
# Validiert die GDPR-Migrationen

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Configuration
DB_HOST="${DB_HOST:-order-hub-db}"
DB_PORT="${DB_PORT:-5432}"
DB_NAME="${DB_NAME:-order_hub}"
DB_USER="${DB_USER:-order_hub_user}"
DB_PASSWORD="${DB_PASSWORD:-}"

echo -e "${GREEN}=== GDPR Migration Validation ===${NC}\n"

# Check if database is accessible
if ! PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -c "SELECT 1" >/dev/null 2>&1; then
  echo -e "${RED}✗ Database not accessible${NC}"
  echo "  Host: $DB_HOST:$DB_PORT"
  echo "  Database: $DB_NAME"
  echo "  User: $DB_USER"
  exit 1
fi

echo -e "${GREEN}✓ Database accessible${NC}\n"

# Run validation queries
PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" \
  -f "$(dirname "$0")/migration-validation.sql"

echo -e "\n${GREEN}=== Migration Validation Complete ===${NC}"



