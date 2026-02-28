# payments.mojo.frontend

**Admin Dashboard für payments.mojo - Visualisierung und Verwaltung von Orders, Payments, Tenants und mehr**

---

## 📋 Übersicht

payments.mojo.frontend ist das Next.js-basierte Admin-Dashboard für die Verwaltung des payments.mojo Backends. Es bietet eine intuitive Benutzeroberfläche für die Verwaltung von Bestellungen, Zahlungen, Tenants und mehr.

**Version:** 0.4.17  
**Node.js:** >= 20.20.0  
**Package Manager:** pnpm@9.15.0

---

## 🛠️ Tech Stack

- **Framework:** Next.js 15 + TypeScript
- **Authentication:** auth.mojo (zentraler Auth-Service)
- **UI Framework:** @mojo/design (MojoShell, MojoSidebar, TenantSwitcher)
- **Styling:** TailwindCSS
- **State Management:** React Query (@tanstack/react-query)
- **Server:** Docker mit Node.js

## Features

- 🔐 **auth.mojo Authentication** - Zentraler Login-Service
- 🏢 **Multi-Tenancy** - Tenant-Switcher mit auth.mojo Organizations
- 📊 Dashboard mit Statistiken
- 📦 Order-Liste mit Filtern
- 💳 Payment-Liste mit Filtern
- 🔍 Detailansichten für Orders und Payments
- 👥 Tenant-Verwaltung (nur Platform Admins)
- ⚙️ Settings-Verwaltung (nur Platform Admins)
- 🔑 API-Key-Verwaltung
- 👤 Rollenbasierte Navigation (Platform Admin vs Organization Member)

---

## Multi-Tenancy mit auth.mojo

### TenantContext

Das Frontend verwendet einen `TenantContext` zur Verwaltung des aktiven Tenants:

```typescript
import { useTenant } from '@/contexts/TenantContext';

function MyComponent() {
  const { activeTenant, isPlatformView, switchToPlatform, switchToTenant } = useTenant();
  
  // activeTenant enthält:
  // - id: Tenant-UUID oder 'platform'
  // - name: Anzeigename
  // - slug: URL-Slug
  // - type: 'platform' | 'organization' | 'personal'
  // - role: 'owner' | 'admin' | 'member'
}
```

### Tenant-Switcher

Der Header enthält einen Tenant-Switcher, der:
- Alle Organizations des Users von auth.mojo anzeigt
- "MOJO Platform" Option für Platform Admins
- Automatisch Daten neu lädt bei Tenant-Wechsel

### API-Client Integration

Der API-Client sendet automatisch den `X-Tenant-Id` Header:

```typescript
// In api.ts
if (globalTenantIdGetter) {
  const tenantId = globalTenantIdGetter();
  if (tenantId) {
    headers.set('X-Tenant-Id', tenantId);
  }
}
```

---

## Rollenbasierte Navigation

### Platform Admin

- Sieht alle Tenants und deren Daten
- Kann "MOJO Platform" im Tenant-Switcher wählen
- Hat Zugriff auf Tenant-Verwaltung und Settings

### Organization Member

- Sieht nur Daten der eigenen Organization(s)
- Kann zwischen eigenen Organizations wechseln
- Kein Zugriff auf Platform-Admin-Features

---

## Seiten-Struktur

### App Router (Next.js 14)

```text
src/app/
├── (dashboard)/           # Dashboard Layout Group
│   ├── layout.tsx         # Dashboard Layout mit MojoShell
│   ├── page.tsx           # Dashboard Startseite
│   ├── orders/            # Order-Seiten
│   │   ├── page.tsx       # Order-Liste
│   │   └── [id]/page.tsx  # Order-Details
│   ├── payments/          # Payment-Seiten
│   │   ├── page.tsx       # Payment-Liste
│   │   └── [id]/page.tsx  # Payment-Details
│   ├── tenants/           # Tenant-Seiten (Platform Admin)
│   ├── api-keys/          # API-Key-Verwaltung
│   └── settings/          # Settings (Platform Admin)
├── sign-in/[[...sign-in]]/ # Redirect zu auth.mojo/login
├── sign-up/[[...sign-up]]/ # Redirect zu auth.mojo/signup
├── auth/callback/          # Callback von auth.mojo mit Token
└── layout.tsx              # Root Layout mit AuthProvider
```

### Komponenten-Struktur

```text
src/
├── components/
│   ├── layout/
│   │   ├── Header.tsx         # Top-Header mit Tenant-Switcher
│   │   ├── Sidebar.tsx        # Navigation (MojoSidebar)
│   │   └── DashboardLayout.tsx # MojoShell Wrapper
│   └── ui/                    # UI-Komponenten
├── contexts/
│   ├── AuthProvider.tsx       # Authentication Context
│   └── TenantContext.tsx      # Tenant State Management
├── lib/
│   ├── api.ts                 # API-Client mit X-Tenant-Id
│   └── utils.ts               # Utilities
└── types/
    └── index.ts               # TypeScript-Typen
```

---

## 🚀 Quick Start

> **⚠️ WICHTIG:** Für die lokale Entwicklung wird **PM2** verwendet, um alle Services des MOJO Ökosystems zu verwalten.

**Empfohlen: PM2 verwenden (alle Services)**
```bash
# Im MOJO Root-Verzeichnis
cd ../..
./scripts/pm2-start.sh
```

**Nur dieser Service (nur für Tests):**

### Voraussetzungen

- Node.js >= 20.20.0
- Backend API läuft auf `http://localhost:3000`
- auth.mojo Service erreichbar (oder DEV_MOCK_AUTH=true für lokale Entwicklung)

### Environment Variables

```bash
# .env.local
NEXT_PUBLIC_AUTH_MOJO_URL=http://localhost:3010
NEXT_PUBLIC_API_URL=http://localhost:3000/api/v1
DEV_MOCK_AUTH=true  # Für lokale Entwicklung ohne auth.mojo
```

**Detaillierte Anleitung:** Siehe [ENV_SETUP_GUIDE.md](./ENV_SETUP_GUIDE.md) für die vollständige Konfiguration.

### Setup

```bash
# Dependencies installieren
pnpm install

# Dev-Server starten
pnpm run dev
```

Dashboard läuft auf: `http://localhost:3001`

Siehe: `/MOJO/PM2-SETUP.md` für die vollständige PM2-Anleitung.

### Build

```bash
# Production Build
pnpm run build

# Start
pnpm run start
```

---

## Docker

Das Admin-Dashboard wird über Docker Compose im Hauptprojekt verwaltet:

```bash
# Development
cd /root/projects/payments.mojo
docker compose up -d frontend

# Logs anzeigen
docker compose logs -f frontend

# Rebuild nach Änderungen
docker compose up -d --build frontend
```

---

## Authentifizierung

### auth.mojo Flow

1. User öffnet Dashboard → Middleware prüft Auth-Status (Token in Cookie)
2. Nicht eingeloggt → Redirect zu `/sign-in`
3. `/sign-in` leitet weiter zu `auth.mojo/login?redirect_uri=...`
4. User loggt sich bei auth.mojo ein
5. auth.mojo erstellt JWT Token → Redirect zu `/auth/callback?token=...`
6. Frontend speichert Token in localStorage und Cookie
7. AuthProvider synchronisiert mit Backend (`/api/v1/auth/me`)
8. TenantContext initialisiert aus auth.mojo Response (tenants Array)

### Middleware

```typescript
// src/middleware.ts
export function middleware(request: NextRequest) {
  const token = request.cookies.get('auth_mojo_token')?.value;
  
  if (!token && !isPublicRoute(pathname)) {
    // Redirect to auth.mojo
    const authUrl = new URL('/login', AUTH_MOJO_URL);
    authUrl.searchParams.set('redirect_uri', callbackUrl);
    return NextResponse.redirect(authUrl);
  }
  
  return NextResponse.next();
}
```

---

## API-Integration

### Orders

- `GET /api/v1/orders` - Liste (gefiltert nach X-Tenant-Id)
- `GET /api/v1/orders/:id` - Details

### Payments

- `GET /api/v1/payments` - Liste (gefiltert nach X-Tenant-Id)
- `GET /api/v1/payments/:id` - Details

### Tenants (Platform Admin)

- `GET /api/v1/tenants` - Liste
- `GET /api/v1/tenants/:id` - Details
- `GET /api/v1/tenants/:id/balance` - Stripe Balance

### Me API

- `GET /api/v1/me/app-entitlements` - App-Berechtigungen

---

## Security

- auth.mojo JWT Authentication
- Middleware-geschützte Routes
- X-Tenant-Id Header für Multi-Tenancy
- Keine Secrets im Frontend-Code
- Circuit Breaker für API-Fehler
- Token in localStorage und Cookie (für SSR)

---

## Token Management

Das Frontend speichert das JWT Token von auth.mojo in:
- **localStorage**: `auth_mojo_token` (für Client-Side API Calls)
- **Cookie**: `auth_mojo_token` (für Middleware/SSR)

Das Token wird automatisch bei Logout gelöscht und der User zu auth.mojo/logout weitergeleitet.

---

## 🧪 Tests

```bash
pnpm test              # Unit Tests
pnpm run test:watch     # Watch Mode
pnpm run test:coverage  # Mit Coverage Report
pnpm run test:e2e       # E2E Tests (Playwright)
```

## 📚 Dokumentation

### Setup & Konfiguration
- [ENV_SETUP_GUIDE.md](./ENV_SETUP_GUIDE.md) - Detaillierte Environment-Variablen Anleitung
- [PACKAGE_MANAGER.md](./PACKAGE_MANAGER.md) - Package Manager (pnpm) Anleitung

### Verwandte Projekte
- [payments.mojo](../payments.mojo/README.md) - Backend API
- [auth.mojo](../../auth.mojo/README.md) - Authentication Service
- [@mojo/design](../../design.mojo/) - Design System

## 🔗 URLs

- **Staging:** https://payments.staging.mojo-institut.de
- **Production:** https://payments.mojo-institut.de

---

**Entwickelt für MOJO Institut** 🚀

**Version:** 0.4.17  
**Zuletzt aktualisiert:** 2026-01-08
