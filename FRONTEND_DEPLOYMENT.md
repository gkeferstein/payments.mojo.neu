# Frontend Deployment Problem und Lösung

## Problem
Traefik erkennt den Frontend-Router nicht, wenn der Container über `docker-compose` gestartet wird, obwohl:
- ✅ Labels sind korrekt im Container vorhanden
- ✅ Container ist im richtigen Netzwerk (mojo-network)
- ✅ traefik.enable=true ist gesetzt
- ✅ Alle Router-Labels sind vorhanden

## Lösung 1: docker run (funktioniert zuverlässig)
Das Frontend kann mit `docker run` gestartet werden - Traefik erkennt den Router sofort.

```bash
./scripts/start-frontend-staging.sh
```

## Lösung 2: docker-compose mit Dictionary-Format
Die Labels in `docker-compose.staging.yml` sind jetzt auf Dictionary-Format umgestellt:
- Statt Liste: `- "traefik.enable=true"`
- Jetzt Dictionary: `traefik.enable: "true"`

## Lösung 3: CI/CD Pipeline anpassen
Die CI/CD Pipeline könnte das Start-Script verwenden statt docker-compose für das Frontend.

## Aktueller Status
- ✅ Labels sind korrekt gesetzt (Dictionary-Format)
- ✅ Router-Regel enthält PathPrefix-Filter
- ⚠️ Traefik erkennt Router nicht sofort (möglicherweise Timing-Problem)
- ✅ Start-Script erstellt: `scripts/start-frontend-staging.sh`
