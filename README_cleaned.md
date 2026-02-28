# Order Hub

Universal Commerce HUB - Central order and payment management system for MOJO Institut.

**Domain**: paymentsapi.mojo-institut.de  
**Status**: MVP Complete ✅

## 🎯 Überblick

Der Order Hub ist ein zentraler Service zur Verwaltung von:
- Bestellungen (Orders)
- Zahlungen (Payments)
- Statusverläufen & Auditing
- Rückmeldungen an externe Systeme (WooCommerce, POS, B2B)

## 🏗️ Architektur

Modularer Monolith mit klarer Domänentrennung:
- **Domains**: Order, Payment, Customer, Event
- **Adapters**: WooCommerce, Stripe, BTCPay
- **API**: REST API v1
- **Infrastructure**: Database, Logging, Monitoring

## ✨ Features

### Implementiert (MVP)
- ✅ Order Management (CRUD, Status-Transitions)
- ✅ Payment Management (CRUD, Provider-Integration)
- ✅ API-Key-Authentifizierung
- ✅ Rate Limiting
- ✅ Idempotenz-Mechanismus
- ✅ Stripe Webhook-Integration
- ✅ BTCPay Webhook-Integration
- ✅ Callback-System für externe Systeme
- ✅ Status-History & Auditing
- ✅ PostgreSQL mit Migrationen
- ✅ Docker-Setup

## 🚀 Quick Start

### Voraussetzungen

- Node.js >= 18.0.0
- PostgreSQL >= 14
- Docker & Docker Compose

### Installation

```bash
# Dependencies installieren
npm install

# Environment-Variablen konfigurieren
cp .env.example .env
# .env Datei anpassen

# Datenbank-Migrationen ausführen
npm run migrate

# Development-Server starten
npm run dev
```

### Mit Docker

**📖 Detaillierte Docker-Dokumentation:** Siehe [docs/DOCKER_SETUP.md](docs/DOCKER_SETUP.md)

## Docker-Architektur

**Aktuelles Setup:** Das Projekt verwendet das **Hauptverzeichnis** (`/root/projects/payments.mojo/`) als primäre Docker-Konfiguration.

### Container-Übersicht

Das Projekt definiert folgende Container:

- **postgres** (order-hub-db) - PostgreSQL 15 Datenbank
- **backend** (order-hub-backend) - Node.js Backend API

**Hinweis:** Das Projekt ist ein reines Backend-API ohne Frontend-Komponenten.

### Docker-Compose-Dateien

- **docker-compose.yml** - Basis-Setup (postgres + backend)
- **docker-compose.dev.yml** - Development Overrides (GitHub Container Registry Images)
- **docker-compose.prod.yml** - Production Overrides (GitHub Container Registry Images)
- **docker-compose.sandbox.yml** - Sandbox/Test Mode Overrides (Environment-Variablen)

### Network & Volume-Konfiguration

Alle Services verwenden:
- **Network:** `mojo-payments-network` (bridge)
- **Volume:** `payments-db` (für PostgreSQL Daten)

### Traefik Routing (Serverseitig)

**WICHTIG:** Traefik wird **serverseitig** konfiguriert und läuft nicht im payments.mojo Repo.

Das Traefik-Routing wird serverseitig konfiguriert in `/root/infrastructure/traefik/config/pos-routers.yml`:
- **Development:** `dev.payments.mojo-institut.de` → `payments-service` (order-hub-backend:3000)
- **Development API:** `dev.payments.mojo-institut.de/api/*` → `payments-service` (order-hub-backend:3000)

**Routing-Struktur:**
- Alle Routes (inkl. Root) zeigen auf das Backend
- API-Routes haben höhere Priorität (priority: 25)
- Root-Routes haben niedrigere Priorität (priority: 20)

Traefik verwendet File Provider für statische Routing-Konfiguration. Services sind im `mojo-payments-network` erreichbar.

### Docker Commands

```bash
# Standard (Development, lokal gebaut)
docker compose up -d --build

# Development Mode (mit GitHub Container Registry Images)
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d

# Production Mode (mit GitHub Container Registry Images)
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d

# Sandbox Mode (für Tests)
docker compose -f docker-compose.yml -f docker-compose.sandbox.yml up -d

# Migrationen ausführen
docker-compose exec backend npm run migrate

# Logs anzeigen
docker-compose logs -f backend
docker-compose logs -f postgres

# Container Status prüfen
docker-compose ps

# Container stoppen
docker-compose down

# Container mit Volumes löschen (ACHTUNG: löscht Daten!)
docker-compose down -v
```

### Ressourcen-Limits

Die Container haben folgende Ressourcen-Limits:

- **postgres:** 1 CPU / 512MB RAM
- **backend:** 2 CPU / 1GB RAM

### Wichtige Hinweise

- Alle Services kommunizieren über das interne `mojo-payments-network`
- Ports werden nicht exponiert (Traefik routet über Network)
- Health-Checks sind für alle Services konfiguriert

## 📡 API Endpoints

### Orders
```
POST   /api/v1/orders                           - Create order
GET    /api/v1/orders/:id                       - Get order by ID
GET    /api/v1/orders/by-source/:source/:id    - Get order by source
GET    /api/v1/orders/:id/history               - Get order history
```

### Payments
```
POST   /api/v1/payments                         - Create payment
GET    /api/v1/payments/:id                     - Get payment by ID
GET    /api/v1/payments/order/:orderId          - Get payments for order
GET    /api/v1/payments/:id/history             - Get payment history
```

### Webhooks
```
POST   /api/v1/webhooks/stripe                  - Stripe webhook
POST   /api/v1/webhooks/btcpay                  - BTCPay webhook
```

**Webhook Idempotency:**
- All webhook events are stored in the `webhook_events` table with a unique `event_id`
- Uses PostgreSQL `ON CONFLICT DO NOTHING RETURNING id` for race-condition-safe duplicate detection
- Duplicate events are automatically detected and skipped
- Ensures webhook handlers are idempotent even with retries or concurrent processing

### Authentication
All endpoints (except webhooks & health) require API key:
```
Authorization: Bearer <your-api-key>
```

### Idempotency
Critical endpoints support idempotency:
```
Idempotency-Key: <unique-key>
```

## 🗄️ Database

### Migrationen

```bash
# Neue Migration erstellen
npm run migrate:make migration_name

# Migrationen ausführen
npm run migrate

# Migration-Status prüfen
npm run migrate:status

# Letzte Migration rückgängig machen
npm run migrate:rollback
```

### Schema

- **customers** - Kundendaten
- **orders** - Bestellungen
- **order_items** - Bestellpositionen
- **payments** - Zahlungen
- **order_status_history** - Order-Status-Historie
- **payment_status_history** - Payment-Status-Historie
- **idempotency_keys** - Idempotenz-Keys
- **webhook_events** - Webhook Events für Idempotency-Checking

## 🧪 Testing

```bash
# Connection testen
npm run test:db

# Schema validieren
npm run validate:schema

# Alle Tests (wenn implementiert)
npm test
```

## 🔒 Sicherheit

- API-Key-Authentifizierung für alle Endpunkte
- Webhook-Signatur-Validierung (Stripe, BTCPay)
- Rate Limiting (100 req/15min standard)
- Idempotenz für kritische Operationen
- HTTPS in Production (empfohlen)
- Helmet Security Headers
- CORS-Konfiguration

## 🛡️ Resilience & Error Handling

### Transaction Management
- **Atomic Operations**: Critical database operations (payment creation, status updates) use transactions
- **Transaction Context Logging**: Transaction errors include context (operation type, entity IDs) for better debugging
- **Automatic Rollback**: Failed transactions are automatically rolled back with detailed error logging

### Error Recovery
- **Stripe Payment Intent Recovery**: If database operations fail after creating a Payment Intent, the system automatically attempts to cancel it
- **Retry Logic**: All external API calls (Stripe) use exponential backoff retry mechanism (3 attempts, 1s initial delay)
- **Graceful Degradation**: Non-critical operations (invoice updates, audit logging) fail gracefully without blocking core functionality

### Webhook Resilience
- **Idempotency**: Webhook events are deduplicated using `webhook_events` table with unique constraint
- **Race Condition Protection**: Uses PostgreSQL `ON CONFLICT DO NOTHING RETURNING id` for safe concurrent processing
- **Fail-Safe Design**: Database errors during idempotency checks cause webhook rejection to prevent duplicate processing

## 📝 Environment-Variablen

Siehe `.env.example` für alle verfügbaren Konfigurationsoptionen.

Wichtigste Variablen:
- `DB_*` - Datenbank-Konfiguration
- `API_KEY_SECRET` / `API_KEYS` - API-Authentifizierung
- `STRIPE_*` - Stripe-Integration
- `BTCPAY_*` - BTCPay-Integration
- `*_CALLBACK_URL` - Callback-URLs für Channels

## 🐳 Docker

```bash
# Build
docker-compose build

# Start
docker-compose up -d

# Logs
docker-compose logs -f

# Stop
docker-compose down
```

## 📊 Monitoring

- Health-Check: `/health`
- API Health: `/api/v1/health`
- Database-Connection-Status
- Connection-Pool-Status

## 🔄 Workflow

### Order-Creation
1. External system (WooCommerce, POS) creates order via API
2. Order Hub validates and stores order
3. Returns order ID
4. External system creates payment
5. Payment provider processes payment
6. Webhook updates payment status
7. Order Hub updates order status
8. Callback sent to external system

### Status-Transitions

**Order**: pending → confirmed → paid → processing → shipped → delivered  
**Payment**: pending → processing → succeeded

All transitions are validated and logged in history tables.

## 🎯 Roadmap

### MVP (Completed)
- [x] Order & Payment Management
- [x] API-Key-Auth & Rate Limiting
- [x] Webhook-Integration (Stripe, BTCPay)
- [x] Status-History & Auditing
- [x] Docker-Setup

### Next Steps
- [ ] Multi-Tenancy Support
- [ ] Advanced Analytics
- [ ] GraphQL API
- [ ] Real-time Updates (WebSocket)

## 🌐 Deployment URLs

- **Development**: dev.payments.mojo-institut.de
- **Production**: paymentsapi.mojo-institut.de

## 🤝 Contributing

Contributions welcome! Please see our contributing guidelines.

## 📄 License

ISC License



