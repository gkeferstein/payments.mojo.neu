# System Status - payments.mojo

**Letzte Aktualisierung:** 2025-12-28

## Übersicht

Diese Dokumentation beschreibt den **tatsächlichen** Implementierungsstatus des payments.mojo Systems basierend auf Code-Review.

---

## ✅ Vollständig implementiert

### Infrastructure & Core

- ✅ **Docker-Setup** - Production-ready mit Compose-Overrides (dev, prod, sandbox)
- ✅ **PostgreSQL Datenbank** - Mit Migrationen und Schema
- ✅ **API-Key Authentifizierung** - Funktioniert vollständig mit Hashing
- ✅ **Rate Limiting** - Implementiert für alle Endpunkte (100 req/15min)
- ✅ **Idempotenz-Mechanismus** - Für kritische Operationen
- ✅ **Strukturiertes Logging** - Winston Logger mit JSON-Format
- ✅ **Health Checks** - `/health`, `/health/ready`, `/health/detailed`
- ✅ **Security Headers** - Helmet konfiguriert
- ✅ **Error Handling** - Global Error Handler mit strukturiertem Logging
- ✅ **Database Migrations** - Knex.js Migration-System

---

### Order Management

- ✅ **Order Endpoints** - Vollständig implementiert mit Datenbank-Zugriff

| Endpoint | Methode | Status | Beschreibung |
|----------|---------|--------|--------------|
| `/api/v1/orders` | GET | ✅ Funktional | Liste aller Orders mit Tenant-Filterung |
| `/api/v1/orders/:id` | GET | ✅ Funktional | Order mit Items abrufen |
| `/api/v1/orders` | POST | ✅ Funktional | Order erstellen (+ automatische Draft-Invoice) |
| `/api/v1/orders/:id/status` | PATCH | ✅ Funktional | Status updaten (+ automatische Invoice-Aktionen) |
| `/api/v1/orders/by-source/:source/:sourceOrderId` | GET | ✅ Funktional | Order nach Source finden |
| `/api/v1/orders/:id/history` | GET | ⚠️ Stub | Gibt leere Liste zurück |

**Features:**
- Automatische Tenant-Filterung für `tenant_admin` Rolle
- Idempotenz bei Order-Erstellung (Source + SourceOrderId)
- Automatische Draft-Invoice bei Erstellung
- Automatische Invoice-Finalisierung bei Status `completed`/`paid`
- Automatische Credit-Note bei Status `cancelled`/`refunded`

---

### Tenant Management

- ✅ **Tenant Endpoints** - Vollständig implementiert

| Endpoint | Methode | Status | Beschreibung |
|----------|---------|--------|--------------|
| `/api/v1/tenants` | POST | ✅ Funktional | Tenant erstellen |
| `/api/v1/tenants` | GET | ✅ Funktional | Alle Tenants auflisten (mit Pagination) |
| `/api/v1/tenants/:id` | GET | ✅ Funktional | Tenant abrufen |
| `/api/v1/tenants/:id` | PUT | ✅ Funktional | Tenant aktualisieren |
| `/api/v1/tenants/:id/onboard` | POST | ✅ Funktional | Stripe Connect Onboarding starten |
| `/api/v1/tenants/:id/status` | GET | ✅ Funktional | Stripe Connect Status abrufen |

**Features:**
- Stripe Connect Express Account Integration
- Platform Fee Konfiguration pro Tenant
- Onboarding Status-Tracking (charges_enabled, payouts_enabled)
- Automatische Status-Updates via Stripe Webhooks

---

### Products Management (NEU)

- ✅ **Products Endpoints** - Vollständig implementiert

| Endpoint | Methode | Status | Beschreibung |
|----------|---------|--------|--------------|
| `/api/v1/products` | GET | ✅ Funktional | Produkte auflisten (mit Tenant-Filter) |
| `/api/v1/products/:id` | GET | ✅ Funktional | Produkt mit Entitlements abrufen |
| `/api/v1/products` | POST | ✅ Funktional | Produkt erstellen |
| `/api/v1/products/:id` | PUT | ✅ Funktional | Produkt aktualisieren |
| `/api/v1/products/:id` | DELETE | ✅ Funktional | Produkt archivieren (soft delete) |
| `/api/v1/products/:id/activate` | POST | ✅ Funktional | Produkt aktivieren |
| `/api/v1/products/:id/entitlements` | GET | ✅ Funktional | Produkt-Entitlements abrufen |
| `/api/v1/products/:id/entitlements` | PUT | ✅ Funktional | Produkt-Entitlements setzen |

**Features:**
- Product Types: `single_purchase`, `subscription`
- Product Status: `draft`, `active`, `archived`
- Billing Intervals: `monthly`, `yearly`, `one_time`
- Stripe-Integration (stripe_product_id, stripe_price_id)
- Entitlement-Mapping (welche Ressourcen ein Produkt gewährt)

---

### Entitlements Management (NEU)

- ✅ **Entitlements Endpoints** - Vollständig implementiert

| Endpoint | Methode | Status | Beschreibung |
|----------|---------|--------|--------------|
| `/api/v1/entitlements` | GET | ✅ Funktional | Entitlements auflisten (Tenant-gefiltert) |
| `/api/v1/entitlements/check` | GET | ✅ Funktional | Berechtigung prüfen |
| `/api/v1/entitlements/:id` | GET | ✅ Funktional | Entitlement abrufen |
| `/api/v1/entitlements/user/:userId` | GET | ✅ Funktional | Alle Entitlements für User |
| `/api/v1/entitlements/order/:orderId` | GET | ✅ Funktional | Alle Entitlements für Order |
| `/api/v1/entitlements/grant` | POST | ✅ Funktional | Manuelle Berechtigung erteilen |
| `/api/v1/entitlements/:id/revoke` | POST | ✅ Funktional | Berechtigung widerrufen |

**Features:**
- Resource Types: `course`, `event`, `exam`, `membership`, `feature`, `content`, `service`
- Entitlement Status: `active`, `expired`, `revoked`
- Automatische Entitlements bei Order-Abschluss
- Zeitlich begrenzte Berechtigungen (ends_at)
- Quantity-basierte Berechtigungen

---

### Invoice Management

- ✅ **Invoice CRUD** - Vollständig implementiert
- ✅ **Invoice PDF-Generierung** - Mit Handlebars Templates
- ✅ **Invoice Templates** - CRUD für Templates
- ✅ **Invoice Export** - Export-Funktionalität
- ✅ **Automatische Invoice-Erstellung** - Bei Order-Erstellung
- ✅ **Automatische Finalisierung** - Bei Order-Status `completed`/`paid`
- ✅ **Automatische Credit-Note** - Bei Order-Status `cancelled`/`refunded`

---

### Payment Provider Integration

- ✅ **Stripe Webhook** - Vollständig implementiert mit Signature-Validierung
- ✅ **Stripe Connect** - Express Accounts, Destination Charges mit Platform Fees
- ✅ **Stripe Terminal mit Connect** - Tap-to-Pay und Kartenleser mit Multi-Tenancy

---

### Stripe Terminal API (NEU)

- ✅ **Terminal Endpoints** - Vollständig implementiert mit Stripe Connect

| Endpoint | Methode | Status | Beschreibung |
|----------|---------|--------|--------------|
| `/api/v1/terminal/connection-token` | POST | ✅ Funktional | Connection Token für Terminal SDK |
| `/api/v1/terminal/payment-intent` | POST | ✅ Funktional | Payment Intent mit Stripe Connect erstellen |
| `/api/v1/terminal/payment/:id/status` | GET | ✅ Funktional | Payment Status abrufen |
| `/api/v1/terminal/payment/:id/capture` | POST | ✅ Funktional | Terminal-Zahlung erfassen |
| `/api/v1/terminal/payment/:id/cancel` | POST | ✅ Funktional | Terminal-Zahlung stornieren |

**Features:**
- Tap-to-Pay am iPhone/Android (NFC Kartenzahlung)
- Physische Kartenleser (Stripe Terminal Hardware)
- Stripe Connect Destination Charges (Multi-Tenancy)
- Automatische Platform Fee Berechnung
- Tenant-basierte Zugriffskontrolle

---

### API Keys

- ✅ **API Key Management** - CRUD, Validierung, Hashing
- ✅ **API Key Authentifizierung** - Middleware implementiert
- ✅ **Rollen:** `platform_admin`, `tenant_admin`

---

### Settings & Channels

- ✅ **Settings Management** - Channel-Konfigurationen
- ✅ **Plugin-Download** - Channel-Plugin Download
- ✅ **Checkout System** - Channel-spezifische Checkouts

---

### Frontend - Admin Dashboard

- ✅ **React Frontend** - Multi-Page Application (MPA)
- ✅ **API-Key Login** - Authentifizierung über API-Key
- ✅ **Rollenbasierte Navigation** - Platform Admin vs Tenant Admin
- ✅ **Dashboard-Seite** - Statistiken
- ✅ **Orders-Seite** - Liste und Details
- ✅ **Payments-Seite** - Liste und Details
- ✅ **API Keys-Seite** - Verwaltung
- ✅ **Tenants-Seite** - Nur für Platform Admins
- ✅ **Settings-Seite** - Nur für Platform Admins
- ✅ **Layout & Navigation** - Sidebar mit rollenbasierter Filterung

---

## ⚠️ Teilweise implementiert (Stubs vorhanden)

### Payment Management

- ⚠️ **Payment Endpoints** - Controller vorhanden, aber geben leere Arrays/404 zurück

| Endpoint | Methode | Status | Beschreibung |
|----------|---------|--------|--------------|
| `/api/v1/payments` | GET | ⚠️ Stub | Gibt leere Liste zurück |
| `/api/v1/payments/:id` | GET | ⚠️ Stub | Gibt 404 zurück |
| `/api/v1/payments` | POST | ⚠️ Stub | Gibt 501 NOT_IMPLEMENTED zurück |
| `/api/v1/payments/order/:orderId` | GET | ⚠️ Stub | Gibt leere Liste zurück |
| `/api/v1/payments/:id/history` | GET | ⚠️ Stub | Gibt leere Liste zurück |

---

### Authentication

- ⚠️ **Session-basierte Authentifizierung** - Endpoints vorhanden, aber nicht implementiert

| Endpoint | Methode | Status | Beschreibung |
|----------|---------|--------|--------------|
| `/api/v1/auth/me` | GET | ✅ Funktional | User-Info via API-Key |
| `/api/v1/auth/login` | POST | ⚠️ Stub | Gibt 501 NOT_IMPLEMENTED zurück |
| `/api/v1/auth/logout` | POST | ⚠️ Stub | Löscht nur Cookie |
| `/api/v1/auth/session` | GET | ⚠️ Stub | Gibt immer null zurück |

**Hinweis:** API-Key Authentifizierung funktioniert vollständig.

---

### Webhooks

- ⚠️ **BTCPay Webhook** - Route vorhanden, gibt 501 zurück
  - `POST /api/v1/webhooks/btcpay` - "BTCPay webhook not yet implemented"

---

## ❌ Nicht implementiert

| Feature | Beschreibung |
|---------|--------------|
| Payment Service | Vollständige Payment CRUD mit Provider-Integration |
| Order History | Status-Historie abrufen |
| Session Service | Session-basierte Authentifizierung |
| BTCPay Webhook | Bitcoin-Zahlungen via BTCPay |
| GraphQL API | Alternative zu REST |
| Real-time Updates | WebSocket-Integration |

---

## API-Endpunkte Übersicht

### Aktiv gemountet (in `src/api/v1/index.ts`)

```typescript
router.use('/auth', authRoutes);
router.use('/orders', ordersRoutes);
router.use('/payments', paymentsRoutes);
router.use('/invoices', invoicesRoutes);
router.use('/invoice-templates', invoiceTemplatesRoutes);
router.use('/webhooks', webhooksRoutes);
router.use('/providers', providersRoutes);
router.use('/settings', settingsRoutes);
router.use('/api-keys', apiKeysRoutes);
router.use('/tenants', tenantsRoutes);
router.use('/products', productsRoutes);
router.use('/entitlements', entitlementsRoutes);
```

### Auskommentiert (nicht aktiv)

```typescript
// router.use('/channels', channelsRoutes);
```

---

## Datenbank-Schema

### Kern-Tabellen
- `customers` - Kundendaten
- `orders` - Bestellungen
- `order_items` - Bestellpositionen
- `payments` - Zahlungen
- `order_status_history` - Order Status-Historie
- `payment_status_history` - Payment Status-Historie

### Multi-Tenancy
- `tenants` - Mandanten
- `tenant_api_keys` - Tenant-spezifische API Keys
- `sessions` - User Sessions (Tabelle existiert, Service nicht)

### Products & Entitlements (NEU)
- `products` - Produkte
- `product_entitlements` - Produkt-Berechtigungszuordnungen
- `entitlements` - User-Berechtigungen

### Zahlungen & Abrechnung
- `payment_providers` - Zahlungsanbieter
- `ledger_entries` - Buchungseinträge
- `invoices` - Rechnungen
- `invoice_templates` - Rechnungsvorlagen
- `invoice_status_history` - Rechnungs-Historie

### System
- `api_keys` - API Keys
- `idempotency_keys` - Idempotenz-Schlüssel
- `webhook_events` - Webhook-Events (Idempotency)
- `channel_configs` - Channel-Konfigurationen
- `audit_log` - Audit-Log

---

## Zusammenfassung

| Kategorie | Status |
|-----------|--------|
| **Orders** | ✅ Funktional (außer History) |
| **Tenants** | ✅ Vollständig mit Stripe Connect |
| **Products** | ✅ Vollständig mit Entitlements |
| **Entitlements** | ✅ Vollständig |
| **Invoices** | ✅ Vollständig mit Automatisierung |
| **Payments** | ⚠️ Nur Stubs |
| **Auth (Session)** | ⚠️ Nur API-Key funktioniert |
| **BTCPay** | ❌ Nicht implementiert |

**Siehe auch:** [TODOS.md](TODOS.md) für ausstehende Implementierungen
