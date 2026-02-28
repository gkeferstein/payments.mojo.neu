#!/bin/bash
# Start-Script für lokale Entwicklung mit Hot Reload
# Startet Backend, Frontend und zeigt Status
# Funktioniert auch in Automator (PATH wird automatisch gesetzt)

set -e

# PATH für Homebrew, Docker und Node.js setzen
# Wichtig für Automator, da dort PATH nicht automatisch gesetzt ist
export PATH="/usr/local/bin:/usr/bin:/bin:/opt/homebrew/bin:/opt/homebrew/sbin:$PATH"

# Node.js PATH (falls über nvm installiert)
if [ -s "$HOME/.nvm/nvm.sh" ]; then
    source "$HOME/.nvm/nvm.sh"
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

echo "🚀 Starte lokale Entwicklung mit Hot Reload..."
echo ""

# Prüfe ob Docker verfügbar ist
if ! command -v docker &> /dev/null; then
    echo "❌ Docker nicht gefunden! Bitte Docker Desktop starten."
    # Zeige Dialog in Automator/GUI
    if command -v osascript &> /dev/null; then
        osascript -e 'display dialog "Docker nicht gefunden!\n\nBitte Docker Desktop starten und erneut versuchen." buttons {"OK"} default button "OK" with icon stop' 2>/dev/null || true
    fi
    exit 1
fi

# Prüfe ob Docker läuft
if ! docker info &> /dev/null; then
    echo "❌ Docker Desktop läuft nicht! Bitte Docker Desktop starten."
    if command -v osascript &> /dev/null; then
        osascript -e 'display dialog "Docker Desktop läuft nicht!\n\nBitte Docker Desktop starten und erneut versuchen." buttons {"OK"} default button "OK" with icon caution' 2>/dev/null || true
    fi
    exit 1
fi

# Prüfe ob Node.js verfügbar ist
if ! command -v node &> /dev/null; then
    echo "❌ Node.js nicht gefunden! Bitte Node.js installieren."
    if command -v osascript &> /dev/null; then
        osascript -e 'display dialog "Node.js nicht gefunden!\n\nBitte Node.js installieren." buttons {"OK"} default button "OK" with icon stop' 2>/dev/null || true
    fi
    exit 1
fi

# Prüfe ob npm verfügbar ist
if ! command -v npm &> /dev/null; then
    echo "❌ npm nicht gefunden! Bitte Node.js installieren."
    if command -v osascript &> /dev/null; then
        osascript -e 'display dialog "npm nicht gefunden!\n\nBitte Node.js installieren." buttons {"OK"} default button "OK" with icon stop' 2>/dev/null || true
    fi
    exit 1
fi

# Prüfe ob Traefik + DB laufen
echo "📋 Prüfe Docker Services..."
if ! docker compose -f "$PROJECT_ROOT/docker-compose.yml" -f "$PROJECT_ROOT/docker-compose.local.yml" ps | grep -q "payments-traefik-local.*Up"; then
    echo "⚠️  Traefik läuft nicht. Starte Traefik + DB..."
    docker compose -f "$PROJECT_ROOT/docker-compose.yml" -f "$PROJECT_ROOT/docker-compose.local.yml" up -d traefik postgres
    sleep 2
fi

# Prüfe ob Backend läuft
if ! lsof -i :3000 | grep -q LISTEN; then
    echo "🔧 Starte Backend auf Port 3000..."
    cd "$PROJECT_ROOT"
    PORT=3000 npm run dev > "$PROJECT_ROOT/logs/backend.log" 2>&1 &
    BACKEND_PID=$!
    echo "   Backend gestartet (PID: $BACKEND_PID)"
    echo $BACKEND_PID > "$PROJECT_ROOT/.backend.pid"
else
    echo "✅ Backend läuft bereits auf Port 3000"
fi

# Prüfe ob Frontend läuft
if ! lsof -i :3001 | grep -q LISTEN; then
    echo "🔧 Starte Frontend auf Port 3001..."
    cd "$PROJECT_ROOT/order-hub-admin"
    PORT=3001 npm run dev > "$PROJECT_ROOT/logs/frontend.log" 2>&1 &
    FRONTEND_PID=$!
    echo "   Frontend gestartet (PID: $FRONTEND_PID)"
    echo $FRONTEND_PID > "$PROJECT_ROOT/.frontend.pid"
else
    echo "✅ Frontend läuft bereits auf Port 3001"
fi

echo ""
echo "✅ Setup abgeschlossen!"
echo ""
echo "📋 URLs:"
echo "   Frontend: http://payments.localhost/"
echo "   API:      http://payments.localhost/api/v1/"
echo "   Health:   http://payments.localhost/health"
echo "   Traefik:  http://localhost:8080/dashboard/"
echo ""
echo "📝 Logs:"
echo "   Backend:  tail -f $PROJECT_ROOT/logs/backend.log"
echo "   Frontend: tail -f $PROJECT_ROOT/logs/frontend.log"
echo ""
echo "🛑 Stoppen:"
echo "   ./scripts/stop-local-dev.sh"
echo ""

