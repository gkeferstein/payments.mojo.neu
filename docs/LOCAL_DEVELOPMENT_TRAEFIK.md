# Lokale Entwicklung mit Traefik + Hot Reload

> **Setup:** Traefik routet zu lokalen Services (ohne Docker) mit Hot Reload  
> **Routing:** Exakt identisch zu Staging/Production  
> **Domain:** `payments.localhost`

## Übersicht

Dieses Setup ermöglicht:
- ✅ **Hot Reload** für Backend und Frontend (ohne Docker)
- ✅ **Identisches Routing** wie Staging/Production
- ✅ **Traefik** für professionelles Routing
- ✅ **Schnelle Entwicklung** ohne Container-Rebuilds

⚠️ **WICHTIG:** Traefik startet die Services NICHT automatisch!
- Traefik ist nur ein Router/Reverse Proxy
- Backend und Frontend müssen manuell gestartet werden
- Verwende `./scripts/start-local-dev.sh` für einfachen Start

## Architektur

```
┌─────────────────┐
│   Traefik       │  Port 80, 8080 (Docker)
│   (Docker)      │
└────────┬────────┘
         │
         │ Routet zu:
         │
    ┌────┴────┐
    │         │
┌───▼───┐ ┌──▼────┐
│Backend│ │Frontend│
│:3001  │ │:3000   │  (Lokal, Hot Reload)
└───────┘ └────────┘
```

## Setup

### Option A: Automatischer Start (Empfohlen)

```bash
# Startet alles automatisch (Traefik + DB + Backend + Frontend)
./scripts/start-local-dev.sh
```

### Option B: Manueller Start

### 1. Traefik + Datenbank starten

```bash
# Traefik und PostgreSQL starten
docker compose -f docker-compose.yml -f docker-compose.local.yml up -d

# Status prüfen
docker compose -f docker-compose.yml -f docker-compose.local.yml ps
```

### 2. Backend starten (Hot Reload)

```bash
cd /Users/g/MOJO/payments.mojo

# Backend auf Port 3001 starten
PORT=3001 npm run dev
```

**Backend läuft auf:** `http://localhost:3001`

### 3. Frontend starten (Hot Reload)

```bash
cd /Users/g/MOJO/payments.mojo/order-hub-admin

# Frontend auf Port 3000 starten
PORT=3000 npm run dev
```

**Frontend läuft auf:** `http://localhost:3000`

### 4. /etc/hosts konfigurieren

Füge folgende Zeile zu `/etc/hosts` hinzu:

```bash
127.0.0.1    payments.localhost
```

**macOS/Linux:**
```bash
sudo nano /etc/hosts
# Füge hinzu: 127.0.0.1    payments.localhost
```

**Windows:**
```
C:\Windows\System32\drivers\etc\hosts
# Füge hinzu: 127.0.0.1    payments.localhost
```

## URLs

Nach dem Setup sind folgende URLs verfügbar:

| URL | Service | Beschreibung |
|-----|---------|--------------|
| `http://payments.localhost/` | Frontend | Admin Dashboard |
| `http://payments.localhost/api/v1/*` | Backend | API Endpoints |
| `http://payments.localhost/health` | Backend | Health Check |
| `http://payments.localhost/landing` | Landing | Landing Page (optional) |
| `http://localhost:8080/dashboard/` | Traefik | Traefik Dashboard |

## Routing-Struktur

**Exakt identisch zu Staging/Production:**

- **Frontend:** `payments.localhost/` (alle Routes außer `/api`, `/health`)
- **API:** `payments.localhost/api/*` → Backend (Port 3001)
- **Health:** `payments.localhost/health` → Backend (Port 3001)
- **Landing:** `payments.localhost/landing` → Landing Page (optional)

## Environment-Variablen

### Backend (.env oder .env.development)

```bash
# Datenbank
DB_HOST=localhost
DB_PORT=5433
DB_NAME=order_hub
DB_USER=order_hub_user
DB_PASSWORD=change_me_in_production

# API
PORT=3001
NODE_ENV=development
APP_ENV=local

# Clerk (optional)
CLERK_SECRET_KEY=sk_test_...

# Stripe (optional)
STRIPE_SECRET_KEY=sk_test_...
```

### Frontend (order-hub-admin/.env.local)

```bash
# API URL - verwendet Traefik Routing
NEXT_PUBLIC_API_URL=http://payments.localhost/api/v1

# Clerk
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
```

## Vorteile

✅ **Hot Reload:** Änderungen werden sofort übernommen  
✅ **Identisches Routing:** Gleiche URLs wie Staging/Production  
✅ **Keine Container-Rebuilds:** Schnellere Entwicklung  
✅ **Traefik Dashboard:** Übersicht über alle Routen  
✅ **Professionell:** Gleiche Architektur wie Production  

## Troubleshooting

### Traefik kann lokale Services nicht erreichen

**Problem:** `host.docker.internal` funktioniert nicht

**Lösung (macOS/Windows):**
- `host.docker.internal` sollte automatisch funktionieren
- Prüfe: `docker compose logs traefik`

**Lösung (Linux):**
- Füge `--add-host=host.docker.internal:host-gateway` zu docker-compose hinzu
- Oder verwende die Host-IP: `172.17.0.1` (Docker Bridge)

### Port bereits belegt

**Problem:** Port 80, 3000 oder 3001 ist bereits belegt

**Lösung:**
```bash
# Prüfe belegte Ports
lsof -i :80
lsof -i :3000
lsof -i :3001

# Beende Prozesse
kill -9 $(lsof -ti:80)
kill -9 $(lsof -ti:3000)
kill -9 $(lsof -ti:3001)
```

### payments.localhost funktioniert nicht

**Problem:** Domain wird nicht aufgelöst

**Lösung:**
1. Prüfe `/etc/hosts`: `127.0.0.1    payments.localhost`
2. Prüfe Traefik Logs: `docker compose logs traefik`
3. Teste direkt: `curl http://payments.localhost/health`

### Backend/Frontend nicht erreichbar

**Problem:** Traefik kann Services nicht erreichen

**Lösung:**
1. Prüfe ob Services laufen: `lsof -i :3000` und `lsof -i :3001`
2. Teste direkt: `curl http://localhost:3001/health`
3. Prüfe Traefik Dashboard: `http://localhost:8080/dashboard/`

## Vergleich: Mit vs. Ohne Docker

| Feature | Mit Docker | Ohne Docker (Hot Reload) |
|---------|------------|--------------------------|
| Hot Reload | ❌ Nein | ✅ Ja |
| Start-Zeit | ⏱️ Langsam | ⚡ Schnell |
| Routing | ✅ Traefik | ✅ Traefik |
| Identisch zu Prod | ✅ Ja | ✅ Ja |
| Debugging | ⚠️ Schwieriger | ✅ Einfacher |

## Automator-App erstellen (Für Laien - GUI)

Für einfaches Starten per Doppelklick kannst du eine Automator-App erstellen:

### 1. Automator öffnen
- Öffne **Automator** (im Applications-Ordner)
- Wähle **"Application"** (nicht "Workflow")

### 2. Script hinzufügen
- Ziehe **"Run Shell Script"** aus der linken Palette in den Workflow
- Stelle sicher, dass **"Shell: /bin/bash"** ausgewählt ist
- Füge folgendes Script ein:

```bash
cd /Users/g/MOJO/payments.mojo
./scripts/start-local-dev.sh
```

### 3. Speichern
- **Cmd+S** drücken
- Name: **"Start Payments.mojo"**
- Speichern als: **Application**
- Speicherort: z.B. Desktop oder Applications

### 4. Verwenden
- **Doppelklick** auf die App → Startet alle Services
- **Im Dock ablegen** für schnellen Zugriff
- **Zu Login Items hinzufügen** (Systemeinstellungen → Benutzer → Login Items) für automatischen Start

### 5. Automator-Einstellungen
- ✅ Shell: `/bin/bash`
- ✅ "Pass input" kann auf "to stdin" oder ignoriert werden
- ✅ Das Script setzt PATH automatisch (funktioniert auch ohne Terminal)

**Hinweis:** Das Script prüft automatisch, ob Docker Desktop läuft und zeigt bei Fehlern einen Dialog an.

## Nächste Schritte

1. ✅ Traefik + DB starten
2. ✅ Backend starten (Port 3000)
3. ✅ Frontend starten (Port 3001)
4. ✅ `/etc/hosts` konfigurieren
5. ✅ `http://payments.localhost` öffnen

**Viel Erfolg! 🚀**

---

## OpenAI Integration (AI-gestützte Hilfe)

Die Help-Seite verfügt über eine optionale OpenAI-Integration für intelligente Fragen & Antworten.

### Environment Variables

```bash
# Optional: OpenAI API Key für AI-gestützte Hilfe
OPENAI_API_KEY=sk-...

# Optional: OpenAI Modell (Standard: gpt-4o-mini)
OPENAI_MODEL=gpt-4o-mini  # oder gpt-4-turbo-preview für bessere Qualität
```

### Funktionsweise

1. **Ohne OPENAI_API_KEY:** Die Hilfe-Seite funktioniert mit lokaler Suche in Artikeln/FAQs
2. **Mit OPENAI_API_KEY:** Zusätzlich KI-gestützte Antworten auf komplexe Fragen

### Modell-Empfehlungen

| Modell | Kosten | Qualität | Empfohlen für |
|--------|--------|----------|---------------|
| `gpt-4o-mini` | 💰 Günstig | ⭐⭐⭐ Gut | Standard, Kostenoptimierung |
| `gpt-4-turbo-preview` | 💰💰 Mittel | ⭐⭐⭐⭐ Sehr gut | Bessere Antworten |
| `gpt-4o` | 💰💰💰 Teuer | ⭐⭐⭐⭐⭐ Excellent | Maximale Qualität |

### API-Endpunkte

- `POST /api/v1/help/ask` - KI-gestützte Frage stellen
- `GET /api/v1/help/health` - Status der AI-Integration prüfen

### Sicherheit

- ⚠️ Der OpenAI API-Key wird **nur im Backend** verwendet
- ⚠️ Niemals im Frontend oder Client-Code speichern
- ✅ Rate Limiting ist aktiviert (Standard: 10 Anfragen/Minute)
- ✅ Nur authentifizierte Benutzer können die AI-Hilfe nutzen

