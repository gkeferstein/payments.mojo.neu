# Port-Audit - payments.mojo

**Datum:** 2025-01-XX  
**Zweck:** Prüfung der Port-Konsistenz gemäß zentraler PORT-CONVENTIONS.md

## Zentrale Portkonventionen (Referenz)

Siehe: `/MOJO/PORT-CONVENTIONS.md`

| Projekt | Frontend | Backend/API | Database | CMS/Directus | Setup |
|---------|----------|-------------|----------|--------------|-------|
| **payments.mojo** | 80/443 (Traefik) | 80/443 (Traefik) | **5433** | - | Lokal mit Docker + Traefik |
| **campus.mojo** | **3002** | **3003** | **5434** | **8055** | Lokal OHNE Docker |
| **messaging.mojo** | - | **3020** | **5435** | - | Lokal OHNE Docker |
| **account.mojo** | **3004** | **3005** | **5436** | - | Lokal OHNE Docker |

## Aktuelle Konfiguration payments.mojo

### docker-compose.local.yml

**Traefik:**
- Port 80 (HTTP)
- Port 8080 (Dashboard)

**Backend:**
- Intern: Port 3000
- Exposed: Port 3000 (Host-Port)
- Traefik Route: `api.localhost/api`

**Frontend:**
- Intern: Port 3000
- Exposed: Kein Host-Port (nur über Traefik)
- Traefik Route: `localhost` (ohne `/api`, `/health`)

**PostgreSQL:**
- Intern: Port 5432
- Exposed: Port 5433 (Host-Port) ✅

**Landing Page:**
- Intern: Port 80
- Traefik Route: `localhost/landing`

### Hardcoded Port-Referenzen

**Für lokale Entwicklung ohne Docker:**
- Frontend API-URLs: `http://localhost:3001/api/v1` (Backend Port 3001)
- Backend Standard-Port: `process.env.PORT || 3000`

## Potenzielle Konflikte

### ✅ Keine Konflikte (korrekt zugewiesen)

1. **PostgreSQL (5433):** ✅
   - payments.mojo: 5433
   - campus.mojo: 5434
   - messaging.mojo: 5435
   - account.mojo: 5436
   - Keine Überschneidungen

2. **Directus (8055):** ✅
   - Nur campus.mojo nutzt 8055
   - Keine Konflikte

### ⚠️ Potenzielle Konflikte

1. **Port 3000 (Backend payments.mojo):**
   - **Problem:** payments.mojo Backend läuft auf Port 3000 (exposed)
   - **Konflikt:** account.mojo Frontend sollte auf 3004 laufen, aber könnte versehentlich auf 3000 laufen
   - **Lösung:** 
     - Mit Traefik: Backend läuft intern auf 3000, kein Host-Port nötig
     - Ohne Traefik: Backend sollte auf 3001 laufen (gemäß zentraler Dokumentation)

2. **Port 3000 (Frontend payments.mojo):**
   - **Problem:** Frontend läuft intern auf 3000
   - **Konflikt:** Wenn Frontend und Backend beide auf 3000 laufen (ohne Traefik), gibt es Konflikte
   - **Lösung:** Mit Traefik ist das OK (beide intern auf 3000, routing über Traefik)

3. **Port 80 (Traefik):**
   - **Problem:** Traefik nutzt Port 80
   - **Konflikt:** Wenn andere Services auch Port 80 nutzen wollen
   - **Lösung:** Nur payments.mojo nutzt Traefik lokal, andere Services nutzen direkte Ports

## Empfehlungen

### ✅ Aktuelle Konfiguration (mit Traefik)

**Für lokale Entwicklung MIT Docker + Traefik:**
- ✅ Backend: Intern 3000, über Traefik auf `api.localhost`
- ✅ Frontend: Intern 3000, über Traefik auf `localhost`
- ✅ PostgreSQL: 5433 (Host-Port)
- ✅ Keine Host-Ports für Backend/Frontend nötig (nur über Traefik)

**Status:** ✅ Konsistent mit zentraler Dokumentation

### ⚠️ Für lokale Entwicklung OHNE Docker

**Wenn Backend/Frontend lokal ohne Docker laufen:**
- ⚠️ Backend sollte auf Port **3001** laufen (nicht 3000)
- ⚠️ Frontend sollte auf Port **3000** laufen
- ⚠️ Hardcoded Referenzen zeigen bereits auf Port 3001 ✅

**Status:** ⚠️ Teilweise konsistent - Backend Standard ist 3000, sollte 3001 sein

## Checkliste

- [x] PostgreSQL Port 5433 zugewiesen und dokumentiert
- [x] Traefik Ports 80, 8080 zugewiesen
- [x] Backend intern Port 3000 (mit Traefik) ✅
- [x] Frontend intern Port 3000 (mit Traefik) ✅
- [x] Hardcoded Referenzen für lokale Entwicklung ohne Docker auf 3001 ✅
- [ ] Backend Standard-Port sollte 3001 sein (nicht 3000) ⚠️
- [x] Keine Konflikte mit anderen MOJO-Services

## Zusammenfassung

**Status:** ✅ **Größtenteils konsistent**

**Kleinere Verbesserungen:**
1. Backend Standard-Port in `src/index.ts` sollte 3001 sein (nicht 3000)
2. Dokumentation in `.ports-overview.md` ist korrekt
3. docker-compose.local.yml ist korrekt für Traefik-Setup

**Keine kritischen Konflikte** mit anderen MOJO-Services, da:
- payments.mojo nutzt Traefik (Port 80, 8080)
- Andere Services nutzen direkte Ports (3002+, 5434+)
- PostgreSQL Ports sind eindeutig zugewiesen (5433, 5434, 5435, 5436)




