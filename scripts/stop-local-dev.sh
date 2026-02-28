#!/bin/bash
# Stop-Script für lokale Entwicklung

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

echo "🛑 Stoppe lokale Entwicklung..."

# Stoppe Backend
if [ -f "$PROJECT_ROOT/.backend.pid" ]; then
    BACKEND_PID=$(cat "$PROJECT_ROOT/.backend.pid")
    if ps -p $BACKEND_PID > /dev/null 2>&1; then
        echo "   Stoppe Backend (PID: $BACKEND_PID)..."
        kill $BACKEND_PID 2>/dev/null || true
    fi
    rm -f "$PROJECT_ROOT/.backend.pid"
fi

# Stoppe Frontend
if [ -f "$PROJECT_ROOT/.frontend.pid" ]; then
    FRONTEND_PID=$(cat "$PROJECT_ROOT/.frontend.pid")
    if ps -p $FRONTEND_PID > /dev/null 2>&1; then
        echo "   Stoppe Frontend (PID: $FRONTEND_PID)..."
        kill $FRONTEND_PID 2>/dev/null || true
    fi
    rm -f "$PROJECT_ROOT/.frontend.pid"
fi

# Alternative: Stoppe alle Node-Prozesse auf den Ports
echo "   Prüfe Ports 3000 und 3001..."
lsof -ti :3000 | xargs kill -9 2>/dev/null || true
lsof -ti :3001 | xargs kill -9 2>/dev/null || true

echo "✅ Lokale Entwicklung gestoppt"
echo ""
echo "💡 Docker Services (Traefik + DB) laufen weiter."
echo "   Zum Stoppen: docker compose -f docker-compose.yml -f docker-compose.local.yml down"




