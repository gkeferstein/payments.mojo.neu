# payments.mojo

**Multi-Tenant Payment & Order Processing API für MOJO Institut**

---

## 📋 Übersicht

payments.mojo ist die zentrale API für die Verwaltung von Bestellungen, Zahlungen, Rechnungen und Multi-Tenant-Operationen im MOJO Ökosystem.

**Version:** 0.5.0  
**Node.js:** >= 20.20.0  
**Package Manager:** pnpm@9.15.0

---

## 🚀 Quick Start

> **⚠️ WICHTIG:** Für die lokale Entwicklung wird **PM2** verwendet, um alle Services des MOJO Ökosystems zu verwalten.

**Empfohlen: PM2 verwenden (alle Services)**
```bash
# Im MOJO Root-Verzeichnis
cd ../..
./scripts/pm2-start.sh
```

**Nur dieser Service (empfohlen für lokale Entwicklung):**
```bash
# 1. Datenbank starten (Docker - konsistent mit Staging/Production)
docker compose -f docker-compose.local-db.yml up -d

# 2. Dependencies installieren
pnpm install

# 3. Datenbank migrieren
pnpm run migrate

# 4. Backend starten (Hot Reload - Port 3000)
pnpm run dev
```

**Warum Docker für Datenbank?**
- ✅ Konsistent über alle Umgebungen (Local → Staging → Production)
- ✅ Einfach zu resetten: `docker compose -f docker-compose.local-db.yml down -v`
- ✅ Keine System-Abhängigkeiten (macOS, Linux, Windows identisch)
- ✅ Gleiche PostgreSQL-Version wie Production

Siehe: `/MOJO/PM2-SETUP.md` für die vollständige PM2-Anleitung.

**Detaillierte Setup-Anleitung:** Siehe [SETUP.md](./SETUP.md)

## 📦 Architektur

```
src/
├── adapters/           # Externe Service-Adapter (Stripe)
├── api/
│   ├── middleware/     # Auth, Rate-Limiting, Error-Handling
│   └── v1/             # REST API Endpoints
├── domains/            # Business Logic (DDD)
│   ├── order/          # Bestellungen
│   ├── payment/        # Zahlungen
│   ├── invoice/        # Rechnungen
│   ├── product/        # Produkte
│   ├── customer/       # Kunden
│   └── tenant/         # Multi-Tenancy
├── infrastructure/     # Database, Auth, Logging, etc.
├── jobs/               # Cron-Jobs (WooCommerce-Sync)
└── utils/              # Utilities
```

## 🔐 Authentifizierung

Das Backend unterstützt drei Authentifizierungsmethoden:

```typescript
// JWT via auth.mojo
Authorization: Bearer <jwt_token>

// API Key
Authorization: Bearer <api_key>

// Service-to-Service
Authorization: Bearer <SERVICE_API_KEY>
```

### Unified Auth Middleware

```typescript
import { auth } from './api/middleware';

// Standard Auth (JWT oder API Key)
router.get('/orders', auth(), ordersController.list);

// Optional Auth
router.get('/products', auth({ optional: true }), productsController.list);

// Platform Admin erforderlich
router.get('/tenants', auth({ requirePlatformAdmin: true }), tenantsController.list);
```

## 🏢 Multi-Tenancy

Jeder Request ist einem Tenant zugeordnet. Die Tenant-Isolation wird automatisch durch das BaseRepository gewährleistet:

```typescript
// Automatische Tenant-Isolation
const orders = await orderRepository.findAll({ tenantId: req.tenantId });
```

## 📡 API Endpoints

| Endpoint | Beschreibung |
|----------|-------------|
| `GET /health` | Health Check |
| `GET /api/v1/orders` | Bestellungen abrufen |
| `POST /api/v1/payments` | Zahlung erstellen |
| `GET /api/v1/invoices` | Rechnungen abrufen |
| `GET /api/v1/stats` | Statistiken |
| `POST /api/v1/webhooks/stripe` | Stripe Webhooks |

## 🐳 Docker

### Lokale Entwicklung (Empfohlen ✅)

**Docker für Datenbank + Lokales Backend (Hot Reload):**

```bash
# 1. Datenbank starten (Docker - konsistent mit Staging/Production)
docker compose -f docker-compose.local-db.yml up -d

# 2. Backend lokal starten (Hot Reload)
pnpm install
pnpm run migrate
pnpm run dev
```

**Warum Docker für Datenbank?**
- ✅ Konsistent mit Staging/Production
- ✅ Einfach zu resetten: `docker compose -f docker-compose.local-db.yml down -v`
- ✅ Gleiche PostgreSQL-Version wie Production
- ✅ Keine System-Abhängigkeiten

### Vollständiges Docker-Setup (Mit Traefik)

```bash
# Alle Services in Docker (Traefik + DB + Backend)
docker compose -f docker-compose.yml -f docker-compose.local.yml up -d
```

### Staging

```bash
docker compose -f docker-compose.yml -f docker-compose.staging.yml up -d
```

### Production

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

**Detaillierte Anleitung:** Siehe [docs/DOCKER_SETUP.md](./docs/DOCKER_SETUP.md)

## 📁 Verwandte Repositories

| Repository | Beschreibung |
|------------|-------------|
| [payments.mojo.frontend](https://github.com/gkeferstein/payments.mojo.frontend) | Admin Dashboard (Next.js) |
| [help.mojo](https://github.com/gkeferstein/help.mojo) | AI-Powered Help Service |
| [auth.mojo](https://github.com/gkeferstein/auth.mojo) | Authentication Service |

## 📋 Environment Variables

Die vollständige Liste der Environment Variables findest du in [env.example](./env.example).

**Wichtige Variablen:**

```bash
# Database (Lokale Entwicklung mit Docker)
DB_HOST=localhost          # Für Docker-Container auf localhost
DB_PORT=5432              # Port-Mapping von Docker
DB_NAME=order_hub
DB_USER=order_hub_user
DB_PASSWORD=local_dev_password_123

# Database (Backend in Docker)
DB_HOST=postgres          # Docker Service-Name (wenn Backend auch in Docker)
DB_PORT=5432              # Interner Port im Docker-Netzwerk

# Security
API_KEY_SECRET=CHANGE_ME_MIN_32_CHARACTERS_STRONG_SECRET
JWT_SECRET=CHANGE_ME_MIN_32_CHARACTERS_STRONG_SECRET
ENCRYPTION_KEY=CHANGE_ME_MIN_32_CHARACTERS_STRONG_ENCRYPTION_KEY
CALLBACK_SECRET=CHANGE_ME_MIN_32_CHARACTERS_STRONG_SECRET

# Auth.mojo (zentraler Auth-Service)
AUTH_API_URL=http://localhost:3010/api/v1
AUTH_INTERNAL_SECRET=CHANGE_ME_INTERNAL_SECRET  # Muss mit INTERNAL_API_SECRET in auth.mojo übereinstimmen

# Stripe
STRIPE_SECRET_KEY=sk_test_xxxx
STRIPE_WEBHOOK_SECRET=whsec_xxxx

# Service-to-Service
SERVICE_API_KEY=CHANGE_ME_TO_SECURE_KEY
```

**Detaillierte Anleitung:** Siehe [ENV_SETUP_GUIDE.md](../payments.mojo.frontend/ENV_SETUP_GUIDE.md) für die vollständige Konfiguration aller Services.

## 🧪 Tests

```bash
pnpm test              # Unit Tests
pnpm run test:watch     # Watch Mode
pnpm run test:coverage  # Mit Coverage Report
```

## 📚 Dokumentation

### Setup & Konfiguration
- [SETUP.md](./SETUP.md) - Detaillierte Setup-Anleitung für neue Entwickler
- [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) - Deployment-Anleitung für Production
- [PACKAGE_MANAGER.md](./PACKAGE_MANAGER.md) - Package Manager (pnpm) Anleitung

### Architektur & Design
- [Repository-Aufteilung](./REPOSITORY_SPLIT.md)
- [Domain-Konsolidierung](./DOMAIN_CONSOLIDATION.md)
- [Help-Service Extraktion](./HELP_MOJO_EXTRACTION.md)

### Verwandte Projekte
- [payments.mojo.frontend](../payments.mojo.frontend/README.md) - Admin Dashboard (Next.js)

## 🔗 URLs

- **Staging:** https://payments.staging.mojo-institut.de
- **Production:** https://payments.mojo-institut.de
- **API Health:** https://payments.mojo-institut.de/health

---

## 📦 Verwandte Repositories

| Repository | Beschreibung | Link |
|------------|-------------|------|
| **payments.mojo.frontend** | Admin Dashboard (Next.js) | [README](../payments.mojo.frontend/README.md) |
| **auth.mojo** | Zentraler Authentication Service | [GitHub](https://github.com/gkeferstein/auth.mojo) |
| **help.mojo** | AI-Powered Help Service | [GitHub](https://github.com/gkeferstein/help.mojo) |

---

**Version:** 0.5.0  
**Lizenz:** ISC  
**Author:** MOJO Institut  
**Zuletzt aktualisiert:** 2026-01-08
