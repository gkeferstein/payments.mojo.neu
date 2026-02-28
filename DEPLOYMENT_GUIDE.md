# Deployment Guide - payments.mojo

**Version:** 0.5.0  
**Letzte Aktualisierung:** 2026-01-08

## Übersicht

Dieser Guide beschreibt den vollständigen Deployment-Prozess für payments.mojo in Production.

---

## Voraussetzungen

### System Requirements
- Node.js >= 18.0.0
- PostgreSQL >= 14.0
- PM2 (für Process Management)
- Docker & Docker Compose (optional, für lokale Entwicklung)

### Environment Variables
Alle erforderlichen Environment Variables sind in `.env.example` dokumentiert.

**KRITISCH:** Folgende Secrets MÜSSEN in Production gesetzt werden:
- `DB_PASSWORD` - Starke Datenbank-Passwörter
- `API_KEY_SECRET` - Secret für API Key Signing
- `JWT_SECRET` - Secret für JWT Token Verification
- `ENCRYPTION_KEY` - Encryption Key (min. 32 Zeichen)
- `CALLBACK_SECRET` - Secret für Webhook Callbacks
- `STRIPE_SECRET_KEY` - Stripe Live Secret Key
- `STRIPE_WEBHOOK_SECRET` - Stripe Webhook Secret

---

## Pre-Deployment Checklist

### 1. Code Quality
- [ ] Alle Tests bestehen: `npm test`
- [ ] Test Coverage >= 70%: `npm run test:coverage`
- [ ] Linting ohne Fehler: `npm run lint`
- [ ] Type Checking ohne Fehler: `npm run type-check`

### 2. Security
- [ ] Alle Secrets sind gesetzt (keine Default-Werte)
- [ ] Security Audit durchgeführt
- [ ] Dependencies aktualisiert: `npm audit`
- [ ] Keine bekannten Vulnerabilities

### 3. Database
- [ ] Migrationen getestet: `npm run migrate`
- [ ] Rollback-Strategie dokumentiert
- [ ] Backup vor Migration erstellt
- [ ] Database Indexes optimiert

### 4. Configuration
- [ ] Environment Variables dokumentiert
- [ ] CORS Origins konfiguriert
- [ ] Rate Limiting konfiguriert
- [ ] Logging Level auf `info` oder `warn` (nicht `debug`)

---

## Deployment Process

### Option A: PM2 Deployment (Empfohlen)

#### 1. Build
```bash
cd /path/to/payments.mojo
npm install
npm run build
```

#### 2. Environment Setup
```bash
# Kopiere .env.example zu .env und fülle alle Werte aus
cp .env.example .env
nano .env  # Bearbeite alle Secrets
```

#### 3. Database Migration
```bash
# WICHTIG: Backup vor Migration!
pg_dump -h $DB_HOST -U $DB_USER -d $DB_NAME > backup_$(date +%Y%m%d_%H%M%S).sql

# Migration ausführen
npm run migrate
```

#### 4. Start mit PM2
```bash
# Start mit PM2
pm2 start ecosystem.config.js --only payments.mojo-api

# Oder mit Update
pm2 start ecosystem.config.js --only payments.mojo-api --update-env
```

#### 5. Verify
```bash
# Health Check
curl http://localhost:3000/health

# Metrics
curl http://localhost:3000/metrics

# API Docs
curl http://localhost:3000/api-docs
```

### Option B: Docker Deployment

#### 1. Build Docker Image
```bash
docker build -t payments-mojo:0.5.0 .
```

#### 2. Run Container
```bash
docker run -d \
  --name payments-backend \
  --env-file .env \
  -p 3000:3000 \
  payments-mojo:0.5.0
```

#### 3. Docker Compose (Empfohlen)
```bash
docker compose -f docker-compose.prod.yml up -d
```

---

## Post-Deployment Verification

### 1. Health Checks
```bash
# Basic Health
curl http://localhost:3000/health

# Expected Response:
# {
#   "status": "ok",
#   "service": "order-hub",
#   "version": "0.5.0",
#   "checks": {
#     "database": { "status": "ok" }
#   }
# }
```

### 2. API Endpoints
```bash
# Test Authentication
curl -H "Authorization: Bearer $JWT_TOKEN" \
  http://localhost:3000/api/v1/auth/me

# Test Stats (requires tenant context)
curl -H "Authorization: Bearer $JWT_TOKEN" \
  -H "X-Tenant-Id: $TENANT_ID" \
  http://localhost:3000/api/v1/stats/dashboard
```

### 3. Monitoring
```bash
# Prometheus Metrics
curl http://localhost:3000/metrics?format=prometheus

# JSON Metrics
curl -H "Authorization: Bearer $API_KEY" \
  http://localhost:3000/metrics
```

### 4. Logs
```bash
# PM2 Logs
pm2 logs payments.mojo-api

# Docker Logs
docker logs payments-backend -f
```

---

## Rollback Procedure

### 1. Stop Current Version
```bash
# PM2
pm2 stop payments.mojo-api

# Docker
docker stop payments-backend
```

### 2. Restore Previous Version
```bash
# PM2: Start previous version
pm2 start ecosystem.config.js --only payments.mojo-api

# Docker: Use previous image tag
docker run -d --name payments-backend payments-mojo:0.4.0
```

### 3. Database Rollback (if needed)
```bash
# Rollback last migration
npm run migrate:rollback

# Or restore from backup
psql -h $DB_HOST -U $DB_USER -d $DB_NAME < backup_YYYYMMDD_HHMMSS.sql
```

---

## Monitoring & Alerting

### Prometheus Setup

1. **Configure Prometheus** to scrape metrics:
```yaml
# prometheus.yml
scrape_configs:
  - job_name: 'payments-backend'
    scrape_interval: 15s
    metrics_path: '/metrics'
    params:
      format: ['prometheus']
    static_configs:
      - targets: ['localhost:3000']
```

2. **Key Metrics to Monitor:**
   - `http_requests_total` - Request volume
   - `http_request_duration_seconds` - Response times
   - `http_errors_total` - Error rate
   - `db_queries_total` - Database query volume
   - `db_query_duration_seconds` - Query performance
   - `payments_total` - Payment processing volume

### Alerting Rules

**Error Rate Alert:**
```yaml
- alert: HighErrorRate
  expr: rate(http_errors_total[5m]) > 0.05
  for: 5m
  annotations:
    summary: "High error rate detected"
```

**Response Time Alert:**
```yaml
- alert: HighResponseTime
  expr: histogram_quantile(0.95, http_request_duration_seconds) > 2
  for: 5m
  annotations:
    summary: "95th percentile response time > 2s"
```

**Database Connection Alert:**
```yaml
- alert: DatabaseConnectionPoolExhausted
  expr: db_connection_pool_size{state="waiting"} > 5
  for: 2m
  annotations:
    summary: "Database connection pool exhausted"
```

---

## Troubleshooting

### Common Issues

#### 1. Server won't start
```bash
# Check logs
pm2 logs payments.mojo-api --lines 50

# Check if port is in use
lsof -i :3000

# Check environment variables
pm2 env payments.mojo-api
```

#### 2. Database Connection Issues
```bash
# Test database connection
psql -h $DB_HOST -U $DB_USER -d $DB_NAME

# Check connection pool
curl http://localhost:3000/metrics | jq '.data.database.pool'
```

#### 3. High Memory Usage
```bash
# Check memory
pm2 monit

# Restart if needed
pm2 restart payments.mojo-api
```

#### 4. Slow Queries
```bash
# Check slow queries
curl http://localhost:3000/metrics | jq '.data.database.slowQueries'
```

---

## Maintenance

### Regular Tasks

#### Daily
- [ ] Check error logs
- [ ] Monitor metrics dashboard
- [ ] Verify backups

#### Weekly
- [ ] Review slow queries
- [ ] Check database size
- [ ] Update dependencies (if needed)

#### Monthly
- [ ] Security audit
- [ ] Performance review
- [ ] Capacity planning

---

## Support

Bei Problemen:
1. Prüfe Logs: `pm2 logs payments.mojo-api`
2. Prüfe Health: `curl http://localhost:3000/health`
3. Prüfe Metrics: `curl http://localhost:3000/metrics`
4. Kontaktiere: support@mojo-institut.de

---

## Changelog

### Version 0.5.0
- ✅ Prometheus Metrics Integration
- ✅ OpenAPI/Swagger Documentation
- ✅ Enhanced Error Handling
- ✅ Production Readiness Improvements

