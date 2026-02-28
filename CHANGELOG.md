# Changelog

All notable changes to payments.mojo will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.3.0] - 2025-12-30

### Added
- Order Management System mit automatischer Invoice-Erstellung
- Payment Processing mit Stripe Integration
- Invoice Management mit PDF-Generierung
- Multi-Tenancy Support mit Stripe Connect
- Tenant Management mit API Keys
- Channel-spezifische Checkout-Endpoints (schnelltest, woocommerce, pos, b2b)
- Stripe Terminal Integration
- Webhook-System für Stripe Events
- API-Key-Authentifizierung
- Rate Limiting
- Idempotenz-Mechanismus
- Health Check Endpoints
- Docker-Setup mit Traefik Integration
- CI/CD Pipeline mit GitHub Actions

### Changed
- Entitlement-Management nach admin.mojo ausgelagert
- Affiliate-System nach admin.mojo ausgelagert
- Product-Entitlements bleiben (nur Zuordnung, keine User-Entitlements)
- Onboarding-Schritte: Alle Pflichtschritte werden jetzt per API verifiziert (Stripe, Kanal)
- Stripe Onboarding ist erst abgeschlossen wenn `details_submitted`, `charges_enabled` UND `payouts_enabled` alle true sind

### Removed (Frontend)
- **Produkte-Seite** (`/products`) - Product Management für v0.3.0 nicht benötigt
- **Allgemein-Einstellungen** (`/settings`) - Keine Funktion für v0.3.0
- **Onboarding-Schritt "Erstes Produkt anlegen"** - Wird später wieder hinzugefügt

### Deprecated
- `/api/v1/me/entitlements` - Nutze admin.mojo/api/v1/entitlement-registry stattdessen
- `/api/v1/orders/:id/commission` - Nutze admin.mojo/api/v1/commissions stattdessen

### Fixed
- README.md aktualisiert mit korrekter Domain
- Leere Verzeichnisse bereinigt
- API-Routes konsistent registriert
- Stripe Onboarding-Status wird korrekt angezeigt (nicht vorzeitig als "erledigt")

### Security
- Secrets-Validierung bei Startup
- API-Key Hashing
- Helmet Security Headers
- Rate Limiting aktiviert

## [Unreleased]

### Planned for v0.4.0
- PDF ZIP Export für Invoices
- BTCPay Webhook Integration
- Ledger Domain Implementation
- Comprehensive Test Suite
- OpenAPI/Swagger Documentation
- Enhanced Monitoring & Metrics


