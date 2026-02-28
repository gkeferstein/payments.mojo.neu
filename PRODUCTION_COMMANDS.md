# Production Server Diagnose-Befehle

Diese Befehle können direkt auf dem Production-Server ausgeführt werden, um den Status zu prüfen.

## 1. Container Status prüfen

```bash
# Alle Container anzeigen
docker ps -a --filter "name=payments"

# Container Health Status
docker inspect --format='{{.State.Health.Status}}' payments-frontend-prod
docker inspect --format='{{.State.Health.Status}}' payments-backend-prod
```

## 2. Container Logs prüfen

```bash
# Frontend Logs (letzte 50 Zeilen)
docker logs payments-frontend-prod --tail 50

# Backend Logs (letzte 50 Zeilen)
docker logs payments-backend-prod --tail 50

# Alle Logs mit Timestamps
docker logs payments-frontend-prod --timestamps --tail 100
```

## 3. Health Checks (lokal im Container)

```bash
# Frontend Health Check (intern)
docker exec payments-frontend-prod wget -q -O- --timeout=5 http://localhost:3000

# Backend Health Check (intern)
docker exec payments-backend-prod wget -q -O- --timeout=5 http://localhost:3000/health
```

## 4. Traefik Routing prüfen

```bash
# Traefik Container finden
docker ps --filter "name=traefik"

# Traefik API - Routers prüfen
docker exec mojo-traefik wget -qO- http://localhost:8080/api/http/routers | grep payments

# Traefik API - Services prüfen
docker exec mojo-traefik wget -qO- http://localhost:8080/api/http/services | grep payments
```

## 5. Externe URLs testen

```bash
# Health Check
curl -v https://payments.mojo-institut.de/health

# Frontend
curl -v https://payments.mojo-institut.de

# API
curl -v https://payments.mojo-institut.de/api/health
```

## 6. Docker Network prüfen

```bash
# Network Status
docker network inspect mojo-network --format '{{range .Containers}}{{.Name}} {{end}}'

# Container im Network
docker network inspect mojo-network | grep -A 10 "Containers"
```

## 7. Docker Compose Status

```bash
cd /root/projects/payments.mojo
docker-compose -f docker-compose.production.yml ps
docker-compose -f docker-compose.production.yml logs --tail=50
```

## 8. Vollständiger Diagnose-Script

```bash
cd /root/projects/payments.mojo
./scripts/production-diagnostics.sh
```

## 9. Container neu starten (falls nötig)

```bash
cd /root/projects/payments.mojo
docker-compose -f docker-compose.production.yml restart frontend
docker-compose -f docker-compose.production.yml restart backend
```

## 10. Container Logs in Echtzeit

```bash
# Frontend Logs live
docker logs -f payments-frontend-prod

# Backend Logs live
docker logs -f payments-backend-prod
```
