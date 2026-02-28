# Development nginx-Konfiguration Setup

## Übersicht

Die Development-Umgebung läuft auf `dev.mojo-institut.de` mit dem Sub-Pfad `/payments.mojo/`.

**URLs:**
- Frontend: `https://dev.mojo-institut.de/payments.mojo/`
- API: `https://dev.mojo-institut.de/payments.mojo/api/`
- Health Check: `https://dev.mojo-institut.de/payments.mojo/health`

## Voraussetzungen

1. **DEV-Server**: 116.203.109.90 (dev.mojo-institut.de)
2. **nginx** läuft als Docker-Container oder System-Service
3. **SSL-Zertifikate** für `dev.mojo-institut.de` (Let's Encrypt oder self-signed)

## Setup-Schritte

### Automatisches Setup (Empfohlen)

Verwende das Setup-Script für automatische Konfiguration:

```bash
cd /root/projects/payments.mojo
bash scripts/setup-dev-nginx.sh
```

Das Script führt automatisch alle Schritte aus:
- Kopiert nginx-Konfiguration in den Container
- Prüft/erstellt SSL-Zertifikate
- Testet nginx-Konfiguration
- Lädt nginx neu
- Validiert das Setup

### Manuelles Setup

### 1. nginx-Konfiguration kopieren

Die nginx-Konfiguration befindet sich in:
```
nginx-proxy/conf.d/dev.mojo-institut.de.conf
```

**Auf dem DEV-Server:**

```bash
# Projektverzeichnis
cd /root/projects/payments.mojo

# Prüfe ob nginx als Docker-Container läuft
NGINX_CONTAINER=$(docker ps --format '{{.Names}}' | grep -E "nginx-proxy|nginx" | head -1 || echo "")

if [ -n "$NGINX_CONTAINER" ]; then
  # Kopiere Konfiguration in nginx-Container
  docker cp nginx-proxy/conf.d/dev.mojo-institut.de.conf "$NGINX_CONTAINER:/etc/nginx/conf.d/dev.mojo-institut.de.conf"
  echo "✅ Konfiguration kopiert"
else
  # nginx läuft als System-Service
  sudo cp nginx-proxy/conf.d/dev.mojo-institut.de.conf /etc/nginx/sites-available/dev.mojo-institut.de.conf
  sudo ln -sf /etc/nginx/sites-available/dev.mojo-institut.de.conf /etc/nginx/sites-enabled/dev.mojo-institut.de.conf
  echo "✅ Konfiguration kopiert"
fi
```

### 2. SSL-Zertifikate einrichten

**Falls Let's Encrypt verwendet wird:**

```bash
# Prüfe ob Zertifikate vorhanden sind
sudo ls -la /etc/letsencrypt/live/dev.mojo-institut.de/

# Falls nicht vorhanden, erstelle sie mit certbot
sudo certbot certonly --standalone -d dev.mojo-institut.de
```

**Falls self-signed Zertifikate verwendet werden:**

```bash
# Erstelle self-signed Zertifikat (nur für Development!)
sudo mkdir -p /etc/letsencrypt/live/dev.mojo-institut.de/
sudo openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout /etc/letsencrypt/live/dev.mojo-institut.de/privkey.pem \
  -out /etc/letsencrypt/live/dev.mojo-institut.de/fullchain.pem \
  -subj "/CN=dev.mojo-institut.de"
```

### 3. nginx-Konfiguration testen

```bash
# Falls nginx als Docker-Container läuft
docker exec "$NGINX_CONTAINER" nginx -t

# Falls nginx als System-Service läuft
sudo nginx -t
```

### 4. nginx neu laden

```bash
# Verwende das reload-Script
cd /root/projects/payments.mojo
bash scripts/reload-nginx.sh

# Oder manuell:
# Docker-Container:
docker exec "$NGINX_CONTAINER" nginx -s reload

# System-Service:
sudo systemctl reload nginx
```

### 5. Verifikation

```bash
# Teste Health Check
curl https://dev.mojo-institut.de/payments.mojo/health

# Teste Frontend
curl -I https://dev.mojo-institut.de/payments.mojo/

# Teste API
curl -I https://dev.mojo-institut.de/payments.mojo/api/v1/health
```

## Troubleshooting

### Problem: 502 Bad Gateway

**Ursache**: Backend-Container ist nicht im `proxy-network` oder läuft nicht.

**Lösung**:
```bash
# Prüfe ob Backend läuft
docker ps | grep order-hub-backend

# Prüfe Netzwerk
docker network inspect default_proxy-network | grep order-hub-backend

# Starte Backend neu
cd /root/projects/payments.mojo
docker compose up -d backend
```

### Problem: SSL-Zertifikat-Fehler

**Ursache**: Zertifikate fehlen oder sind abgelaufen.

**Lösung**:
```bash
# Prüfe Zertifikate
sudo certbot certificates

# Erneuere Zertifikate
sudo certbot renew
```

### Problem: 404 Not Found

**Ursache**: nginx-Konfiguration wurde nicht geladen oder ist falsch.

**Lösung**:
```bash
# Prüfe ob Konfiguration vorhanden ist
docker exec "$NGINX_CONTAINER" ls -la /etc/nginx/conf.d/ | grep dev.mojo-institut.de

# Prüfe nginx-Logs
docker logs "$NGINX_CONTAINER" | tail -50

# Lade nginx neu
docker exec "$NGINX_CONTAINER" nginx -s reload
```

### Problem: /health gibt HTML zurück

**Ursache**: nginx leitet `/health` nicht korrekt zum Backend weiter.

**Lösung**:
```bash
# Prüfe nginx-Konfiguration
docker exec "$NGINX_CONTAINER" cat /etc/nginx/conf.d/dev.mojo-institut.de.conf | grep -A 10 "location.*health"

# Stelle sicher, dass location = /payments.mojo/health vor location /payments.mojo/ kommt
# Lade nginx neu
docker exec "$NGINX_CONTAINER" nginx -s reload
```

## Automatisches Setup-Script

Ein automatisches Setup-Script kann erstellt werden:

```bash
#!/bin/bash
# scripts/setup-dev-nginx.sh

set -e

PROJECT_DIR="/root/projects/payments.mojo"
cd "$PROJECT_DIR"

echo "🔧 Setup Development nginx-Konfiguration"
echo "========================================"

# 1. Kopiere Konfiguration
NGINX_CONTAINER=$(docker ps --format '{{.Names}}' | grep -E "nginx-proxy|nginx" | head -1 || echo "")

if [ -n "$NGINX_CONTAINER" ]; then
  echo "📋 Kopiere nginx-Konfiguration..."
  docker cp nginx-proxy/conf.d/dev.mojo-institut.de.conf "$NGINX_CONTAINER:/etc/nginx/conf.d/dev.mojo-institut.de.conf"
  echo "✅ Konfiguration kopiert"
else
  echo "❌ nginx-Container nicht gefunden"
  exit 1
fi

# 2. Teste Konfiguration
echo ""
echo "🔍 Teste nginx-Konfiguration..."
if docker exec "$NGINX_CONTAINER" nginx -t; then
  echo "✅ nginx-Konfiguration ist gültig"
else
  echo "❌ nginx-Konfiguration ist ungültig!"
  exit 1
fi

# 3. Lade nginx neu
echo ""
echo "🔄 Lade nginx neu..."
if docker exec "$NGINX_CONTAINER" nginx -s reload; then
  echo "✅ nginx erfolgreich neu geladen"
else
  echo "❌ Fehler beim Neuladen von nginx"
  exit 1
fi

# 4. Verifikation
echo ""
echo "🔍 Verifiziere Setup..."
sleep 2
if curl -f -s --max-time 5 https://dev.mojo-institut.de/payments.mojo/health >/dev/null 2>&1; then
  echo "✅ Health Check erfolgreich"
else
  echo "⚠️ Health Check fehlgeschlagen - prüfe Backend-Container"
fi

echo ""
echo "✅ Development nginx-Setup abgeschlossen!"
echo "🌐 Frontend: https://dev.mojo-institut.de/payments.mojo/"
echo "🌐 API: https://dev.mojo-institut.de/payments.mojo/api/"
```

## Weitere Informationen

- **Production Setup**: Siehe [DEPLOYMENT.md](../.github/DEPLOYMENT.md)
- **Deployment URLs**: Siehe [DEPLOYMENT_URLS.md](../DEPLOYMENT_URLS.md)
- **nginx-Konfigurationen**: Siehe `nginx-proxy/conf.d/`

---

**Letzte Aktualisierung**: 2024-12-15

