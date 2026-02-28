# payments.mojo v0.3.0 Release Notes

**Release Date:** December 30, 2025  
**Status:** Stable Release

## 🎉 Highlights

payments.mojo v0.3.0 is the first stable release of the Universal Commerce HUB, providing a comprehensive order and payment management system for MOJO Institut.

## 🚀 New Features

### Core Functionality
- **Order Management System** - Complete CRUD operations with status transitions and history tracking
- **Payment Processing** - Multi-provider payment processing with Stripe integration
- **Invoice Management** - Automated invoice generation with PDF export and CSV export
- **Invoice Templates** - Customizable invoice templates with Handlebars
- **Multi-Tenancy Support** - Full tenant isolation with Stripe Connect integration
- **Product Management** - Product catalog with entitlement mapping
- **Customer Management** - Centralized customer data management

### Integration & APIs
- **Stripe Connect** - Express accounts and destination charges
- **Stripe Terminal** - Point-of-sale payment processing
- **Channel-Specific Checkouts** - Dedicated endpoints for schnelltest, woocommerce, pos, and b2b
- **Webhook System** - Idempotent webhook processing for Stripe events
- **API-Key Authentication** - Platform and tenant-scoped API keys
- **Rate Limiting** - Configurable rate limiting per API key

### Infrastructure
- **Docker Setup** - Complete Docker Compose configuration with Traefik integration
- **CI/CD Pipeline** - Automated build, test, and deployment with GitHub Actions
- **Database Migrations** - Version-controlled schema migrations with Knex
- **Health Checks** - Comprehensive health check endpoints
- **Logging** - Structured logging with Winston
- **Error Handling** - Centralized error handling with proper HTTP status codes

## ⚠️ Breaking Changes

### Entitlement & Affiliate Migration
- **Entitlement Management** has been moved to `admin.mojo`
  - Old endpoint: `GET /api/v1/me/entitlements` (deprecated)
  - New endpoint: `admin.mojo/api/v1/entitlement-registry`
  - Migration: Update API calls to use admin.mojo endpoints

- **Affiliate System** has been moved to `admin.mojo`
  - Old endpoint: `GET /api/v1/orders/:id/commission` (deprecated)
  - New endpoint: `admin.mojo/api/v1/commissions/by-order/:orderId`
  - Migration: Update API calls to use admin.mojo endpoints

- **Product-Entitlement Mapping** remains in payments.mojo
  - This is only the mapping between products and entitlements
  - User entitlements are managed in admin.mojo

## 📝 Migration Guide

### For Existing Installations

1. **Update Environment Variables**
   ```bash
   # No new required variables, but review .env.example for recommended settings
   ```

2. **Run Database Migrations**
   ```bash
   npm run migrate
   ```

3. **Update API Integrations**
   - Replace entitlement API calls with admin.mojo endpoints
   - Replace affiliate commission API calls with admin.mojo endpoints
   - Update product-entitlement mapping if needed

4. **Docker Deployment**
   ```bash
   docker-compose pull
   docker-compose up -d
   ```

## 🔒 Security

- API Key hashing and secure storage
- Helmet security headers
- Rate limiting per API key
- Input sanitization
- SQL injection prevention
- XSS protection
- Secrets validation on startup

## 📊 API Version

- **API Version:** v1
- **Application Version:** 0.3.0
- **Base Path:** `/api/v1`

## 🐛 Known Issues

- PDF ZIP export for invoices is planned for v0.4.0 (currently returns 501)
- BTCPay webhook integration is planned for v0.4.0 (currently returns 501)
- Ledger domain implementation is planned for v0.4.0

## 📚 Documentation

- **README.md** - Complete project documentation
- **CHANGELOG.md** - Detailed changelog
- **API Documentation** - See README.md for endpoint documentation
- **SECURITY.md** - Security policy and best practices
- **CONTRIBUTING.md** - Contribution guidelines

## 🔗 Links

- **Repository:** https://github.com/gkeferstein/payments.mojo
- **Documentation:** See README.md
- **Issues:** https://github.com/gkeferstein/payments.mojo/issues

## 🙏 Acknowledgments

Thank you to all contributors and the MOJO Institut team for making this release possible.

---

**Next Release:** v0.4.0 (Planned)
- PDF ZIP export for invoices
- BTCPay webhook integration
- Ledger domain implementation
- Comprehensive test suite
- OpenAPI/Swagger documentation



