# Release-Pipeline Fehleranalyse

**Datum:** 2026-01-01  
**Pipeline:** `.github/workflows/ci-release.yml`

---

## 🔍 Identifizierte Fehlerquellen

### 1. ❌ Container Scanning (Zeile 157-165)

**Problem:**
- Trivy-Scan ist auf `exit-code: '1'` gesetzt (fehlschlägt bei CRITICAL/HIGH Vulnerabilities)
- Obwohl `continue-on-error: true` gesetzt ist, könnte dies bei bestimmten Konfigurationen die Pipeline stoppen

**Lösung:**
```yaml
- name: Container Scanning (strict - fails on CRITICAL/HIGH)
  uses: aquasecurity/trivy-action@master
  continue-on-error: true  # ✅ Bereits gesetzt
  with:
    image-ref: ${{ env.REGISTRY }}/${{ env.IMAGE_NAME }}-api:${{ needs.prepare-release.outputs.version }}
    format: 'sarif'
    output: 'container-scan.sarif'
    exit-code: '1'  # ⚠️ Könnte problematisch sein
    severity: 'CRITICAL,HIGH'
```

**Empfehlung:** Prüfe ob tatsächlich CRITICAL/HIGH Vulnerabilities gefunden wurden.

---

### 2. ❌ Image-Verifikation (Zeile 109-155)

**Problem:**
- Pipeline prüft, ob Backend-Image mit Version-Tag existiert
- Falls nicht, wird `main-latest` als Fallback verwendet
- **KRITISCH:** Wenn beide nicht existieren, schlägt die Pipeline fehl (exit 1)

**Fehlerstelle:**
```yaml
if ! docker manifest inspect "${FALLBACK_IMAGE}" >/dev/null 2>&1; then
  echo "❌ Backend Image nicht gefunden: ${IMAGE}"
  echo "❌ Auch Fallback-Tag nicht gefunden: ${FALLBACK_IMAGE}"
  exit 1  # ⚠️ Pipeline schlägt hier fehl
fi
```

**Lösung:** Stelle sicher, dass:
1. Staging-Pipeline erfolgreich war und Images gebaut hat
2. Images mit korrektem Tag in GHCR verfügbar sind
3. GHCR_TOKEN korrekt gesetzt ist

---

### 3. ❌ Deployment-Schritt (Zeile 178-710)

**Mögliche Fehlerquellen:**

#### a) Secrets fehlen (Zeile 193-203)
```yaml
if [ -z "${{ secrets.PRODUCTION_SERVER }}" ]; then
  echo "❌ Fehler: PRODUCTION_SERVER Secret nicht gesetzt!"
  exit 1
fi
```

#### b) Image-Pull fehlgeschlagen (Zeile 360)
```yaml
docker pull "$API_IMAGE" || exit 1
```

#### c) VERSION in .env nicht korrekt (Zeile 379-384)
```yaml
if ! grep -q "^VERSION=${VERSION}$" .env; then
  log "❌ FEHLER: VERSION in .env nicht korrekt gesetzt!"
  exit 1
fi
```

#### d) Docker-Compose Image-Mismatch (Zeile 415-421)
```yaml
if [ "$COMPOSE_BACKEND_IMAGE" != "$API_IMAGE" ]; then
  log "❌ FEHLER: docker-compose würde falsches Backend Image verwenden!"
  exit 1
fi
```

#### e) Health Check fehlgeschlagen (Zeile 521-534)
```yaml
if ! check_health "$HEALTH_URL" 30 5; then
  log "❌ Health Check fehlgeschlagen - Rollback"
  exit 1
fi
```

#### f) Falsches Image deployed (Zeile 546-553)
```yaml
if [ "$DEPLOYED_BACKEND_IMAGE" != "$API_IMAGE" ]; then
  log "❌ FEHLER: Falsches Backend Image deployed!"
  exit 1
fi
```

#### g) Routing-Validierung fehlgeschlagen (Zeile 693-698)
```yaml
if [ $ROUTING_ERRORS -gt 0 ]; then
  log "❌ Routing-Validierung fehlgeschlagen: $ROUTING_ERRORS Fehler"
  exit 1
fi
```

---

### 4. ❌ Health Check Job (Zeile 715-753)

**Problem:**
- Health Check schlägt fehl, wenn `/health` Endpoint nicht antwortet
- 10 Versuche mit 5 Sekunden Pause

**Fehlerstelle:**
```yaml
if [ "$HTTP_CODE" = "200" ]; then
  echo "✅ Health-Check erfolgreich"
  exit 0
else
  echo "❌ Health-Check nach $MAX_RETRIES Versuchen fehlgeschlagen"
  exit 1
fi
```

---

## ✅ BEHOBEN: Image-Tag Mismatch (v0.4.1)

**Problem identifiziert:**
- Pipeline verwendete `main-latest` Image, setzte aber `VERSION=v0.4.1` in `.env`
- Docker-Compose expandierte `${VERSION:-v0.3.0}` zu `v0.4.1`
- Validierung erwartete `main-latest`, aber docker-compose würde `v0.4.1` verwenden
- Pipeline schlug mit Fehler fehl: "docker-compose würde falsches Backend Image verwenden"

**Lösung implementiert:**
- Pipeline setzt jetzt `DEPLOYMENT_VERSION` basierend auf dem tatsächlich verwendeten Image-Tag
- Wenn `main-latest` verwendet wird, wird `VERSION=main-latest` in `.env` gesetzt
- Dies stellt sicher, dass docker-compose das richtige Image verwendet

**Änderungen in `.github/workflows/ci-release.yml`:**
- Zeile 256: `ACTUAL_VERSION_TAG` wird initialisiert
- Zeile 266: Wenn `main-latest` verwendet wird, wird `ACTUAL_VERSION_TAG="main-latest"` gesetzt
- Zeile 285: `DEPLOYMENT_VERSION` wird auf `ACTUAL_VERSION_TAG` gesetzt
- Zeile 369: `.env` verwendet jetzt `DEPLOYMENT_VERSION` statt `VERSION`
- Zeile 404: Variable-Expansion verwendet jetzt `DEPLOYMENT_VERSION`

---

## 🔧 Debugging-Schritte

### 1. Prüfe GitHub Actions Logs
```bash
# Im GitHub Repository:
# Actions → Workflow runs → Letzter fehlgeschlagener Run
# Prüfe die Logs jedes Jobs:
# - prepare-release
# - verify-images
# - deploy-production
# - health-check
# - create-release
```

### 2. Prüfe welche Images verfügbar sind
```bash
# Stelle sicher, dass Images in GHCR existieren:
docker pull ghcr.io/gkeferstein/payments.mojo-api:v0.4.1
docker pull ghcr.io/gkeferstein/payments.mojo-api:main-latest
```

### 3. Prüfe Secrets
```bash
# Stelle sicher, dass alle Secrets gesetzt sind:
# - PRODUCTION_SERVER
# - PRODUCTION_SSH_KEY
# - GHCR_TOKEN
```

### 4. Prüfe Container Scanning Ergebnisse
```bash
# Lade das Artifact "container-scan-results" herunter
# Prüfe ob CRITICAL/HIGH Vulnerabilities gefunden wurden
```

---

## 🎯 Wahrscheinlichste Fehlerursachen (Priorität)

### 🔴 HOCH (Wahrscheinlichste Ursachen)

1. **Image nicht gefunden** (verify-images Job)
   - Images wurden nicht in Staging gebaut
   - Falscher Tag verwendet
   - GHCR_TOKEN fehlt oder ist ungültig

2. **Health Check fehlgeschlagen** (deploy-production oder health-check Job)
   - Container startet nicht korrekt
   - Netzwerk-Konfiguration fehlerhaft
   - Traefik-Routing funktioniert nicht

3. **Routing-Validierung fehlgeschlagen** (deploy-production Job)
   - Frontend gibt 404 zurück (Zeile 636-654)
   - Traefik kann Container nicht erreichen
   - Netzwerk-Verbindung fehlt

### 🟡 MITTEL

4. **Container Scanning** (verify-images Job)
   - CRITICAL/HIGH Vulnerabilities gefunden
   - Obwohl `continue-on-error: true`, könnte es bei bestimmten Konfigurationen fehlschlagen

5. **VERSION in .env nicht korrekt** (deploy-production Job)
   - Sed-Befehl funktioniert nicht wie erwartet
   - .env-Datei hat falsches Format

6. **Docker-Compose Image-Mismatch** (deploy-production Job)
   - Variable-Expansion funktioniert nicht korrekt
   - docker-compose.production.yml verwendet falsches Image

---

## ✅ Empfohlene Fixes

### Fix 1: Container Scanning robuster machen
```yaml
- name: Container Scanning (strict - fails on CRITICAL/HIGH)
  uses: aquasecurity/trivy-action@master
  continue-on-error: true
  id: trivy-scan
  with:
    image-ref: ${{ env.REGISTRY }}/${{ env.IMAGE_NAME }}-api:${{ needs.prepare-release.outputs.version }}
    format: 'sarif'
    output: 'container-scan.sarif'
    exit-code: '1'
    severity: 'CRITICAL,HIGH'

- name: Check Container Scan Results
  if: steps.trivy-scan.outcome == 'failure'
  run: |
    echo "⚠️ Container Scan hat Vulnerabilities gefunden"
    echo "⚠️ Prüfe Artifact 'container-scan-results' für Details"
    # Pipeline wird trotzdem fortgesetzt wegen continue-on-error
```

### Fix 2: Besseres Error-Logging bei Image-Verifikation
```yaml
- name: Verify Backend Image Exists
  run: |
    VERSION="${{ needs.prepare-release.outputs.version }}"
    IMAGE="${{ env.REGISTRY }}/${{ env.IMAGE_NAME }}-api:${VERSION}"
    
    echo "🔍 Prüfe ob Backend Image existiert: ${IMAGE}"
    
    # Debug: Zeige verfügbare Tags
    echo "🔍 Verfügbare Tags in Registry:"
    # (kann mit GHCR API gemacht werden)
    
    if docker manifest inspect "${IMAGE}" >/dev/null 2>&1; then
      echo "✅ Backend Image gefunden: ${IMAGE}"
    else
      echo "⚠️ Backend Image nicht mit Tag ${VERSION} gefunden"
      # ... rest of fallback logic
    fi
```

### Fix 3: Health Check robuster machen
```yaml
# Erhöhe Retry-Versuche und füge besseres Logging hinzu
check_health() {
  local url="$1"
  local max_attempts="${2:-50}"  # Erhöht von 30
  local retry_delay="${3:-5}"
  
  log "🔍 Health Check: $url"
  
  for i in $(seq 1 $max_attempts); do
    HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" --max-time 10 -k "$url" 2>/dev/null || echo "000")
    
    if [ "$HTTP_CODE" = "200" ]; then
      log "✅ Health Check erfolgreich (HTTP $HTTP_CODE)"
      return 0
    fi
    
    # Zeige mehr Debug-Info bei Fehlern
    if [ $i -eq 1 ] || [ $((i % 5)) -eq 0 ]; then
      log "⚠️ Health Check fehlgeschlagen (HTTP $HTTP_CODE)"
      log "   Container Status:"
      docker-compose -f "$COMPOSE_FILE" ps || true
    fi
    
    log "⚠️ Warte ${retry_delay}s... (Versuch $i/$max_attempts)"
    sleep $retry_delay
  done
  
  log "❌ Health Check nach $max_attempts Versuchen fehlgeschlagen"
  return 1
}
```

---

## 📋 Checkliste zur Fehlerbehebung

- [ ] Prüfe GitHub Actions Logs für den fehlgeschlagenen Run
- [ ] Identifiziere den fehlgeschlagenen Job
- [ ] Prüfe die spezifische Fehlermeldung im Log
- [ ] Prüfe ob Images in GHCR verfügbar sind
- [ ] Prüfe ob alle Secrets gesetzt sind
- [ ] Prüfe Container Scanning Ergebnisse
- [ ] Prüfe ob Health Check Endpoint erreichbar ist
- [ ] Prüfe Traefik-Routing-Konfiguration
- [ ] Prüfe Netzwerk-Verbindungen (mojo-network)

---

## 🔗 Referenzen

- **Pipeline-Datei:** `.github/workflows/ci-release.yml`
- **Deployment-Dokumentation:** `docs/CI_CD_PIPELINE_UPDATES.md`
- **Production Checklist:** `PRODUCTION_CHECKLIST.md`
- **Docker Compose:** `docker-compose.production.yml`

