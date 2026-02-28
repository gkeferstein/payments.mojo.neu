#!/bin/bash
# Production Deployment Script für payments.mojo
# Automatisiert alle kritischen Deployment-Schritte

set -e  # Exit on error

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$PROJECT_DIR"

# Farben für Output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}🚀 Starting Production Deployment${NC}"
echo "=========================================="

# 1. Prüfe ob .env existiert
if [ ! -f .env ]; then
    echo -e "${RED}❌ ERROR: .env file not found!${NC}"
    echo "Please create .env from env.example and configure all secrets."
    exit 1
fi

# 2. Prüfe kritische Umgebungsvariablen
echo -e "${YELLOW}📋 Checking environment variables...${NC}"
source .env

REQUIRED_VARS=(
    "DB_PASSWORD"
    "API_KEY_SECRET"
    "JWT_SECRET"
    "ENCRYPTION_KEY"
    "CALLBACK_SECRET"
    "CLERK_SECRET_KEY"
    "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY"
)

MISSING_VARS=()
for var in "${REQUIRED_VARS[@]}"; do
    if [ -z "${!var}" ] || [[ "${!var}" == *"CHANGE_ME"* ]] || [[ "${!var}" == *"placeholder"* ]]; then
        MISSING_VARS+=("$var")
    fi
done

if [ ${#MISSING_VARS[@]} -ne 0 ]; then
    echo -e "${RED}❌ ERROR: Missing or invalid environment variables:${NC}"
    printf '%s\n' "${MISSING_VARS[@]}"
    exit 1
fi

echo -e "${GREEN}✅ All required environment variables are set${NC}"

# 3. Git Pull - Hole neueste Version
echo -e "${YELLOW}📥 Pulling latest version from Git...${NC}"
git pull origin main || {
    echo -e "${RED}❌ Git pull failed!${NC}"
    exit 1
}
echo -e "${GREEN}✅ Git pull successful${NC}"

# 4. Prüfe ob mojo-network existiert
echo -e "${YELLOW}🌐 Checking Docker network...${NC}"
if ! docker network inspect mojo-network >/dev/null 2>&1; then
    echo -e "${YELLOW}⚠️  mojo-network not found, creating...${NC}"
    docker network create mojo-network || {
        echo -e "${RED}❌ Failed to create mojo-network!${NC}"
        exit 1
    }
fi
echo -e "${GREEN}✅ mojo-network exists${NC}"

# 5. Stelle sicher, dass Traefik im mojo-network ist
echo -e "${YELLOW}🔗 Ensuring Traefik is in mojo-network...${NC}"
if docker ps --format '{{.Names}}' | grep -q "^mojo-traefik$"; then
    if ! docker network inspect mojo-network --format '{{range .Containers}}{{.Name}} {{end}}' | grep -q "mojo-traefik"; then
        echo -e "${YELLOW}⚠️  Connecting Traefik to mojo-network...${NC}"
        docker network connect mojo-network mojo-traefik || {
            echo -e "${YELLOW}⚠️  Traefik might already be connected${NC}"
        }
    fi
    echo -e "${GREEN}✅ Traefik is in mojo-network${NC}"
else
    echo -e "${YELLOW}⚠️  Traefik container not running, skipping network check${NC}"
fi

# 6. Stoppe alte Container
echo -e "${YELLOW}🛑 Stopping old containers...${NC}"
docker-compose down 2>/dev/null || true
# Entferne auch manuell gestartete Container
docker stop order-hub-frontend order-hub-backend order-hub-landing order-hub-db 2>/dev/null || true
docker rm order-hub-frontend order-hub-backend order-hub-landing order-hub-db 2>/dev/null || true
echo -e "${GREEN}✅ Old containers stopped${NC}"

# 7. Kopiere .npmrc für Frontend-Build
echo -e "${YELLOW}📦 Preparing NPM configuration...${NC}"
if [ -f .npmrc ] && [ ! -f order-hub-admin/.npmrc ]; then
    cp .npmrc order-hub-admin/.npmrc
    echo -e "${GREEN}✅ .npmrc copied to order-hub-admin${NC}"
elif [ -f .npmrc ]; then
    # Aktualisiere .npmrc im order-hub-admin Verzeichnis
    cp .npmrc order-hub-admin/.npmrc
    echo -e "${GREEN}✅ .npmrc updated in order-hub-admin${NC}"
else
    echo -e "${YELLOW}⚠️  .npmrc not found, Frontend build might fail${NC}"
fi

# 8. Baue Images ohne Cache
echo -e "${YELLOW}🔨 Building Docker images (no cache)...${NC}"
docker-compose build --no-cache backend frontend landing || {
    echo -e "${RED}❌ Build failed!${NC}"
    exit 1
}
echo -e "${GREEN}✅ Images built successfully${NC}"

# 9. Starte Container
echo -e "${YELLOW}🚀 Starting containers...${NC}"
docker-compose up -d || {
    echo -e "${RED}❌ Failed to start containers!${NC}"
    exit 1
}
echo -e "${GREEN}✅ Containers started${NC}"

# 10. Warte auf Health Checks
echo -e "${YELLOW}⏳ Waiting for services to be healthy...${NC}"
sleep 10

# Prüfe Backend Health
for i in {1..30}; do
    if docker exec order-hub-backend wget -q -O- http://localhost:3000/health >/dev/null 2>&1; then
        echo -e "${GREEN}✅ Backend is healthy${NC}"
        break
    fi
    if [ $i -eq 30 ]; then
        echo -e "${RED}❌ Backend health check failed after 30 attempts${NC}"
        docker logs order-hub-backend --tail 20
        exit 1
    fi
    sleep 2
done

# Prüfe Frontend (wenn Clerk Keys gesetzt sind)
if [ -n "$CLERK_SECRET_KEY" ] && [ -n "$NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY" ]; then
    for i in {1..30}; do
        if docker exec order-hub-frontend wget -q -O- http://localhost:3000 >/dev/null 2>&1; then
            echo -e "${GREEN}✅ Frontend is responding${NC}"
            break
        fi
        if [ $i -eq 30 ]; then
            echo -e "${YELLOW}⚠️  Frontend health check failed, but continuing...${NC}"
            docker logs order-hub-frontend --tail 20
        fi
        sleep 2
    done
fi

# 11. Prüfe Traefik-Konfiguration
echo -e "${YELLOW}🔍 Verifying Traefik configuration...${NC}"
if docker ps --format '{{.Names}}' | grep -q "^mojo-traefik$"; then
    # Prüfe ob Traefik den Frontend-Container erreichen kann
    if docker exec mojo-traefik wget -q -O- --timeout=3 http://order-hub-frontend:3000 >/dev/null 2>&1; then
        echo -e "${GREEN}✅ Traefik can reach frontend container${NC}"
    else
        echo -e "${YELLOW}⚠️  Traefik cannot reach frontend container, checking network...${NC}"
        if ! docker network inspect mojo-network --format '{{range .Containers}}{{.Name}} {{end}}' | grep -q "mojo-traefik"; then
            echo -e "${YELLOW}⚠️  Connecting Traefik to mojo-network...${NC}"
            docker network connect mojo-network mojo-traefik
            docker restart mojo-traefik
            sleep 5
        fi
    fi
fi

# 12. Finale Statusprüfung
echo -e "${YELLOW}📊 Final status check...${NC}"
docker-compose ps

echo ""
echo -e "${GREEN}✅ Deployment completed successfully!${NC}"
echo ""
echo "Next steps:"
echo "1. Verify the site is accessible: https://payments.mojo-institut.de/"
echo "2. Check logs: docker-compose logs -f"
echo "3. Monitor health: docker-compose ps"
echo ""


