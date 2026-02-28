# Repository-Aufteilung: payments.mojo → 3 Repositories

## Übersicht

Das ursprüngliche `payments.mojo` Repository wird in 3 separate Repositories aufgeteilt:

| Neues Repository | Beschreibung | GitHub URL |
|-----------------|--------------|------------|
| `payments.mojo` | Express/Node.js API | `gkeferstein/payments.mojo` |
| `payments.mojo.frontend` | Next.js Admin Dashboard | `gkeferstein/payments.mojo.frontend` |
| `help.mojo` | AI-Powered Help Microservice | `gkeferstein/help.mojo` |

---

## 1. payments.mojo

### Was kommt rein:
```
payments.mojo/
├── src/                          # Backend-Quellcode
│   ├── adapters/                 # Stripe-Adapter
│   ├── api/                      # API-Routen & Controller
│   ├── domains/                  # Domain-Logik
│   ├── infrastructure/           # DB, Auth, Logging, etc.
│   ├── jobs/                     # Cron-Jobs
│   └── utils/                    # Utilities
├── tests/                        # Unit & Integration Tests
├── scripts/                      # Essenzielle Scripts (6 Stück)
├── docker-compose.yml            # Dev-Konfiguration
├── docker-compose.prod.yml       # Prod-Konfiguration
├── Dockerfile
├── package.json
├── tsconfig.json
└── README.md
```

### Was wird entfernt:
- `order-hub-admin/` → geht in `payments.mojo.frontend`
- `src/api/v1/help/` → geht in `help.mojo`
- `src/App.tsx`, `src/components/`, `src/resources/` → Frontend-Reste entfernen
- Alle unnötigen Scripts (bereits gelöscht: 67 → 6)

### URLs:
- **Staging:** https://payments.staging.mojo-institut.de/api
- **Production:** https://payments.mojo-institut.de/api

---

## 2. payments.mojo.frontend

### Was kommt rein:
```
payments.mojo.frontend/
├── src/
│   ├── app/                      # Next.js App Router
│   ├── components/               # React Components
│   ├── contexts/                 # Auth, Tenant Contexts
│   ├── hooks/                    # Custom Hooks
│   ├── lib/                      # API Client, Utils
│   └── types/                    # TypeScript Types
├── public/                       # Static Assets
├── Dockerfile
├── package.json
├── next.config.mjs
├── tailwind.config.js
└── README.md
```

### Was wird entfernt:
- Backend-bezogene Dateien
- Docker-Compose (nur Dockerfile für Vercel/Container)

### URLs:
- **Staging:** https://payments.staging.mojo-institut.de
- **Production:** https://payments.mojo-institut.de

### Empfehlung:
Das Frontend kann auf **Vercel** deployt werden (kostenlos für Open Source oder Team Plan).

---

## 3. help.mojo

### Was kommt rein:
```
help.mojo/
├── src/
│   ├── controller/
│   │   └── help.controller.ts
│   ├── services/
│   │   ├── api-action.service.ts
│   │   ├── audit-log.service.ts
│   │   ├── codebase-context.service.ts
│   │   ├── data-query.service.ts
│   │   ├── help-knowledge.service.ts
│   │   ├── pii-filter.service.ts
│   │   └── user-context.service.ts
│   └── routes/
│       └── help.routes.ts
├── Dockerfile
├── package.json
└── README.md
```

### Dependencies:
- `openai` (nur hier benötigt!)
- `express`, `dotenv`, `zod`

### URLs:
- Integriert unter `/api/v1/help` auf payments.mojo-institut.de
- Traefik routet Anfragen an help.mojo Container

---

## Migration Steps

### Schritt 1: Backend Repository erstellen
```bash
# Neues Repository auf GitHub erstellen
# Dann lokal:
cd payments.mojo
rm -rf order-hub-admin
rm -rf src/App.tsx src/components src/resources src/providers
git init  # oder existing repo umbenennen
git remote set-url origin git@github.com:gkeferstein/payments.mojo.git
git push -u origin main
```

### Schritt 2: Frontend Repository erstellen
```bash
# Neues Repository auf GitHub erstellen
cd payments.mojo/order-hub-admin
# Neue package.json mit name "payments-mojo-frontend"
git init
git remote add origin git@github.com:gkeferstein/payments.mojo.frontend.git
git push -u origin main
```

### Schritt 3: Help Repository erstellen
```bash
# Neues Repository auf GitHub erstellen
# Code aus HELP_MOJO_EXTRACTION.md migrieren
cd help.mojo
npm init -y
# Code hinzufügen...
git init
git remote add origin git@github.com:gkeferstein/help.mojo.git
git push -u origin main
```

### Schritt 4: CI/CD aktualisieren
- **Backend:** `.github/workflows/` für Backend-Deployments
- **Frontend:** Vercel Integration oder eigene `.github/workflows/`
- **Help:** Eigene `.github/workflows/`

### Schritt 5: Environment Variables

#### Backend (.env)
```bash
DB_HOST=postgres
DB_PASSWORD=...
STRIPE_SECRET_KEY=...
CLERK_SECRET_KEY=...
AUTH_MOJO_URL=https://auth.mojo-institut.de
```

#### Frontend (.env.local)
```bash
NEXT_PUBLIC_API_URL=https://payments.mojo-institut.de/api/v1
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_...
```

#### Help (.env)
```bash
OPENAI_API_KEY=sk-...
PAYMENTS_API_URL=https://payments.mojo-institut.de/api/v1
SERVICE_API_KEY=...
```

---

## Vorteile der Aufteilung

1. **Unabhängige Deployments** - Frontend, Backend und Help können unabhängig deployt werden
2. **Klarere Verantwortlichkeiten** - Jedes Repo hat einen klaren Fokus
3. **Bessere CI/CD** - Schnellere Pipelines pro Repository
4. **Kostenoptimierung** - Frontend auf Vercel (kostenlos), Help nur wenn benötigt
5. **Skalierung** - Services können unabhängig skaliert werden
6. **Team-Arbeit** - Verschiedene Teams/Personen können parallel arbeiten

---

## Aktuelle Änderungen (bereits durchgeführt)

- ✅ Joi entfernt (→ nur noch Zod)
- ✅ Scripts reduziert: 67 → 6
- ✅ Docker-Compose konsolidiert: 5 → 2
- ✅ Help-System extrahiert (Code gelöscht, README erstellt)
- ✅ BaseRepository mit Tenant-Isolation Pattern
- ✅ Unified Auth Middleware
- ✅ OpenAI dependency entfernt
- ✅ package.json umbenannt zu "payments-mojo"

