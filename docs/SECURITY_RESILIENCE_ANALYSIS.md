# 🔐 Sicherheits- und Resilienz-Analyse - payments.mojo

**Datum:** 2025-01-27  
**Version:** 0.3.0  
**Status:** ✅ Gut implementiert, mit gezielten Verbesserungsvorschlägen

---

## 📊 Executive Summary

Die Sicherheitsarchitektur von `payments.mojo` ist **solide implementiert** mit vielen Best Practices. Die Analyse zeigt eine gute Balance zwischen Sicherheit und Praktikabilität. Die vorgeschlagenen Verbesserungen sind **gezielt und ohne Overkill** - sie erhöhen die Resilienz ohne unnötige Komplexität.

### Gesamtbewertung: **8.5/10**

**Stärken:**
- ✅ Umfassende Authentifizierung (Clerk + API Keys)
- ✅ Rate Limiting implementiert
- ✅ Circuit Breaker Pattern für externe Services
- ✅ Webhook-Signatur-Verifizierung (timing-safe)
- ✅ Secrets-Validierung bei Startup
- ✅ SQL Injection Prevention (Knex.js)
- ✅ Input Validation (Joi/Zod)
- ✅ Strukturiertes Logging mit Sanitization
- ✅ Health Checks mit DB-Verbindungstest
- ✅ Request Timeouts
- ✅ Idempotency Keys
- ✅ Retry Logic mit Exponential Backoff

**Verbesserungspotenzial:**
- ⚠️ Request Body Size Limits fehlen
- ⚠️ Database Query Timeouts nicht explizit konfiguriert
- ⚠️ API Key Rotation Strategy fehlt
- ⚠️ Monitoring/Alerting könnte erweitert werden
- ⚠️ CSRF Protection für State-changing Operations
- ⚠️ Rate Limiting pro Tenant/User granularer

---

## 🔐 1. Authentifizierung & Autorisierung

### ✅ Gut implementiert:

1. **Multi-Auth-Support**
   - Clerk JWT Tokens
   - API Keys (Tenant & Service)
   - Session-basierte Auth (optional)
   - Unified Auth Middleware

2. **Token-Validierung**
   - JWT-Verifizierung mit Clerk SDK
   - API Key Hashing (bcrypt)
   - Token-Format-Validierung
   - Expiration-Handling

3. **Tenant-Isolation**
   - Tenant-Auflösung aus Headers
   - Multi-Tenancy-Isolation
   - Tenant-spezifische API Keys

### 💡 Verbesserungsvorschläge:

#### 1.1 API Key Rotation Strategy (Mittel)

**Problem:** Keine automatische Rotation von API Keys

**Lösung:** Rotation-Strategie implementieren

```typescript
// src/infrastructure/auth/api-key-rotation.service.ts
export class ApiKeyRotationService {
  /**
   * Rotiere API Key für einen Tenant
   * Erstellt neuen Key, invalidiert alten nach Grace Period
   */
  async rotateApiKey(tenantId: string, gracePeriodDays: number = 7): Promise<string> {
    // 1. Erstelle neuen Key
    // 2. Setze expires_at auf alte Key + gracePeriodDays
    // 3. Alte Key bleibt gültig während Grace Period
    // 4. Nach Grace Period: Alte Key automatisch invalidieren
  }
}
```

**Priorität:** Mittel  
**Aufwand:** 2-3 Stunden  
**Impact:** Erhöht Sicherheit bei kompromittierten Keys

#### 1.2 API Key Expiration Tracking (Niedrig)

**Problem:** API Keys haben keine Expiration

**Lösung:** Optionales `expires_at` Feld hinzufügen

```sql
ALTER TABLE api_keys ADD COLUMN expires_at TIMESTAMP NULL;
CREATE INDEX idx_api_keys_expires_at ON api_keys(expires_at) WHERE expires_at IS NOT NULL;
```

**Priorität:** Niedrig  
**Aufwand:** 1 Stunde  
**Impact:** Bessere Kontrolle über Key-Lebensdauer

---

## 🛡️ 2. Input Validation & Sanitization

### ✅ Gut implementiert:

1. **Joi/Zod Validation**
   - Request Body Validation
   - Query Parameter Validation
   - Path Parameter Validation
   - Type-safe Schemas

2. **Data Sanitization**
   - Sensitive Fields werden redacted in Logs
   - Rekursive Sanitization
   - Request Body Size Limiting (1000 chars in Logs)

### 💡 Verbesserungsvorschläge:

#### 2.1 Request Body Size Limits (Hoch)

**Problem:** Keine expliziten Limits für Request Body Size

**Lösung:** Body Parser mit Limits konfigurieren

```typescript
// src/index.ts
app.use(express.json({
  limit: '1mb', // Max 1MB für JSON
  verify: (req: any, _res, buf) => {
    if (req.originalUrl.includes('/webhooks/')) {
      req.rawBody = buf.toString();
    }
  },
}));

app.use(express.urlencoded({ 
  extended: true,
  limit: '1mb', // Max 1MB für URL-encoded
}));
```

**Priorität:** Hoch  
**Aufwand:** 15 Minuten  
**Impact:** Verhindert DoS durch große Payloads

#### 2.2 SQL Injection Prevention Audit (Mittel)

**Problem:** Einige `knex.raw()` Aufrufe könnten unsicher sein

**Lösung:** Audit aller `raw()` Aufrufe

**Aktueller Status:** ✅ Alle gefundenen `raw()` Aufrufe sind sicher:
- `db.raw('SELECT 1')` - Keine User-Input
- Migrationen - Statische Queries
- Trigger-Creation - Statische Queries

**Empfehlung:** Code-Review-Guideline für neue `raw()` Aufrufe

**Priorität:** Mittel  
**Aufwand:** 1 Stunde (Audit)  
**Impact:** Verhindert zukünftige SQL Injection

---

## 🚦 3. Rate Limiting

### ✅ Gut implementiert:

1. **Express Rate Limit**
   - Standard: 100 requests / 15 min
   - Strict: 20 requests / 15 min
   - IP-basiert + Token-basiert
   - IPv6 Subnet Handling

2. **Key Generator**
   - Authenticated: Token-basiert
   - Unauthenticated: IP-basiert

### 💡 Verbesserungsvorschläge:

#### 3.1 Tenant-spezifisches Rate Limiting (Mittel)

**Problem:** Rate Limiting ist global, nicht pro Tenant

**Lösung:** Tenant-spezifische Limits

```typescript
// src/api/middleware/rate-limit.middleware.ts
export const tenantRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: async (req) => {
    const tenantId = (req as any).tenantId;
    if (tenantId) {
      // Hole Tenant-spezifisches Limit aus DB
      const tenant = await getTenant(tenantId);
      return tenant?.rateLimit || 100;
    }
    return 100; // Default
  },
  keyGenerator: (req) => {
    const tenantId = (req as any).tenantId;
    return tenantId ? `tenant:${tenantId}` : req.ip;
  },
});
```

**Priorität:** Mittel  
**Aufwand:** 2-3 Stunden  
**Impact:** Faireres Rate Limiting für Multi-Tenant

#### 3.2 Rate Limit Headers (Niedrig)

**Problem:** Rate Limit Info nicht in Response Headers

**Lösung:** Standard Headers aktivieren (bereits konfiguriert, aber prüfen)

```typescript
// Bereits vorhanden in rate-limit.middleware.ts:
standardHeaders: true, // ✅ Bereits aktiviert
legacyHeaders: false,
```

**Status:** ✅ Bereits implementiert

---

## 🔄 4. Resilienz & Fehlerbehandlung

### ✅ Gut implementiert:

1. **Circuit Breaker Pattern**
   - Stripe API
   - Webhook Delivery
   - Campus API
   - Accounts API
   - Registry für Management
   - HALF_OPEN State für Recovery

2. **Retry Logic**
   - Exponential Backoff
   - Konfigurierbare Attempts
   - Retryable Error Detection
   - Timeout-Handling

3. **Error Handling**
   - Strukturierte Error-Klassen
   - User-friendly Messages
   - Stack Traces nur in Development
   - Global Error Handler

4. **Request Timeouts**
   - Konfigurierbar via ENV
   - Default: 30 Sekunden
   - Graceful Timeout-Handling

### 💡 Verbesserungsvorschläge:

#### 4.1 Database Query Timeouts (Hoch)

**Problem:** Keine expliziten Query Timeouts

**Lösung:** Query Timeout in Knex konfigurieren

```javascript
// knexfile.js
production: {
  // ... existing config
  pool: {
    // ... existing pool config
  },
  // Add query timeout
  acquireConnectionTimeout: 60000, // 60 seconds
  // Add statement timeout (PostgreSQL)
  connection: {
    // ... existing connection
    statement_timeout: 30000, // 30 seconds per query
  },
}
```

**Priorität:** Hoch  
**Aufwand:** 30 Minuten  
**Impact:** Verhindert hängende Queries

#### 4.2 Graceful Degradation bei externen Services (Mittel)

**Problem:** Bei Circuit Breaker OPEN werden alle Requests abgelehnt

**Lösung:** Fallback-Mechanismen implementieren

```typescript
// Beispiel: Stripe Payment mit Fallback
async function processPayment(amount: number) {
  try {
    return await circuitBreakers.stripe.execute(() => 
      stripeClient().charges.create({ amount })
    );
  } catch (error) {
    if (error instanceof CircuitOpenError) {
      // Fallback: Queue für späteres Processing
      await queuePaymentForRetry(amount);
      return { status: 'queued', message: 'Payment will be processed when service recovers' };
    }
    throw error;
  }
}
```

**Priorität:** Mittel  
**Aufwand:** 4-6 Stunden  
**Impact:** Bessere User Experience bei Service-Ausfällen

#### 4.3 Health Check Erweiterung (Niedrig)

**Problem:** Health Check prüft nur DB, nicht externe Services

**Lösung:** Erweiterte Health Checks

```typescript
// src/index.ts - /health endpoint erweitern
health.checks.stripe = await checkStripeHealth();
health.checks.circuitBreakers = circuitBreakerRegistry.getAllStats();

// Status: degraded wenn Circuit Breaker OPEN
if (Object.values(health.checks.circuitBreakers).some(s => s.state === 'OPEN')) {
  health.status = 'degraded';
}
```

**Priorität:** Niedrig  
**Aufwand:** 1-2 Stunden  
**Impact:** Bessere Visibility in Service-Status

---

## 🔒 5. Webhook-Sicherheit

### ✅ Gut implementiert:

1. **Signature Verification**
   - Timing-safe Comparison
   - Stripe SDK Integration
   - BTCPay HMAC-SHA256
   - Base64 + Hex Support

2. **Idempotency**
   - PostgreSQL ON CONFLICT
   - Race Condition Protection
   - Event Deduplication

3. **Raw Body Preservation**
   - Für Stripe Webhooks
   - Signature Verification

### 💡 Verbesserungsvorschläge:

#### 5.1 Webhook Retry Strategy (Mittel)

**Problem:** Keine automatische Retry-Strategie für fehlgeschlagene Webhooks

**Lösung:** Retry-Queue implementieren

```typescript
// src/infrastructure/webhooks/webhook-retry.service.ts
export class WebhookRetryService {
  async retryFailedWebhook(webhookId: string, maxRetries: number = 3) {
    // Exponential Backoff: 1min, 5min, 30min
    // Max 3 Retries
    // Nach 3 Fehlern: Alert an Admin
  }
}
```

**Priorität:** Mittel  
**Aufwand:** 3-4 Stunden  
**Impact:** Zuverlässigere Webhook-Verarbeitung

---

## 🗄️ 6. Datenbank-Sicherheit

### ✅ Gut implementiert:

1. **Connection Pooling**
   - Min/Max Connections konfiguriert
   - Timeout-Handling
   - Pool Status Monitoring

2. **SQL Injection Prevention**
   - Knex.js Query Builder
   - Parameterized Queries
   - Keine String-Konkatenation

3. **Transaction Support**
   - Atomic Operations
   - Rollback bei Fehlern
   - Context-Logging

4. **SSL/TLS**
   - Konfigurierbar via ENV
   - Warnung bei Production ohne SSL

### 💡 Verbesserungsvorschläge:

#### 6.1 Database Connection Retry (Mittel)

**Problem:** Bei DB-Verbindungsfehler beim Start: App startet nicht

**Lösung:** Retry-Logic beim App-Start

```typescript
// src/infrastructure/database/connection.ts
export async function connectWithRetry(maxRetries: number = 5): Promise<void> {
  for (let i = 0; i < maxRetries; i++) {
    try {
      await db.raw('SELECT 1');
      logger.info('Database connection established');
      return;
    } catch (error) {
      if (i === maxRetries - 1) throw error;
      logger.warn(`Database connection failed, retrying... (${i + 1}/${maxRetries})`);
      await new Promise(resolve => setTimeout(resolve, 2000 * (i + 1))); // Exponential backoff
    }
  }
}
```

**Priorität:** Mittel  
**Aufwand:** 1 Stunde  
**Impact:** Resilienter App-Start bei temporären DB-Problemen

#### 6.2 Database Query Logging (Niedrig)

**Problem:** Langsame Queries werden nicht geloggt

**Lösung:** Slow Query Logging

```typescript
// src/infrastructure/database/connection.ts
db.on('query', (query: any) => {
  const startTime = Date.now();
  query.on('end', () => {
    const duration = Date.now() - startTime;
    if (duration > 1000) { // Log queries > 1 second
      logger.warn('Slow database query', {
        sql: query.sql.substring(0, 200),
        duration: `${duration}ms`,
        bindings: query.bindings,
      });
    }
  });
});
```

**Priorität:** Niedrig  
**Aufwand:** 30 Minuten  
**Impact:** Bessere Performance-Überwachung

---

## 🔐 7. Secrets Management

### ✅ Gut implementiert:

1. **Secrets Validation**
   - Startup-Validierung
   - Default-Value-Detection
   - Production-Blockierung bei Defaults

2. **Encryption Service**
   - AES-256-GCM
   - Application-Level Secrets verschlüsselt
   - Master Key aus ENV

3. **Secret Sanitization**
   - Keine Secrets in Logs
   - Redacted in Error Messages

### 💡 Verbesserungsvorschläge:

#### 7.1 Secret Rotation ohne Downtime (Mittel)

**Problem:** Secret-Rotation erfordert App-Restart

**Lösung:** Hot-Reload für Secrets (optional)

```typescript
// src/infrastructure/config/encryption.service.ts
// Unterstützung für mehrere Encryption Keys
// Alte Keys bleiben gültig während Migration
```

**Priorität:** Niedrig (nur bei häufiger Rotation nötig)  
**Aufwand:** 4-6 Stunden  
**Impact:** Zero-Downtime Secret Rotation

---

## 📊 8. Monitoring & Observability

### ✅ Gut implementiert:

1. **Strukturiertes Logging**
   - Winston Logger
   - JSON Format
   - Log Levels
   - File + Console Output

2. **Metrics Collection**
   - Request Metrics
   - Error Metrics
   - Histogram Support
   - Summary Endpoint

3. **Health Checks**
   - Database Check
   - Response Time Tracking
   - Status Endpoints

### 💡 Verbesserungsvorschläge:

#### 8.1 Prometheus Metrics Export (Mittel)

**Problem:** Metrics nur im Memory, nicht exportierbar

**Lösung:** Prometheus-Format Endpoint

```typescript
// src/index.ts
app.get('/metrics/prometheus', authenticate, (_req, res) => {
  res.set('Content-Type', 'text/plain');
  // Prometheus-Format exportieren
  // http_request_duration_seconds_bucket{method="GET",path="/api/v1/orders",le="0.1"} 123
});
```

**Priorität:** Mittel  
**Aufwand:** 2-3 Stunden  
**Impact:** Integration mit Prometheus/Grafana

#### 8.2 Request ID Tracking (Niedrig)

**Problem:** Request IDs werden nicht durch alle Services propagiert

**Lösung:** Request ID Middleware erweitern

```typescript
// src/index.ts
app.use((req, res, next) => {
  const requestId = req.headers['x-request-id'] || generateRequestId();
  req.id = requestId;
  res.setHeader('X-Request-ID', requestId);
  
  // In allen Logs verwenden
  logger.setContext({ requestId });
  next();
});
```

**Priorität:** Niedrig  
**Aufwand:** 1 Stunde  
**Impact:** Bessere Traceability

---

## 🚨 9. CSRF Protection

### ⚠️ Fehlend:

**Problem:** Keine CSRF Protection für State-changing Operations

**Lösung:** CSRF Token für POST/PUT/PATCH/DELETE

```typescript
// src/api/middleware/csrf.middleware.ts
import csrf from 'csurf';

// Nur für Browser-Requests (nicht für API Keys)
app.use('/api/v1', (req, res, next) => {
  // Skip CSRF für API Key Auth
  if (req.headers.authorization?.startsWith('Bearer ')) {
    return next();
  }
  // CSRF für Session-based Auth
  csrf({ cookie: true })(req, res, next);
});
```

**Priorität:** Mittel  
**Aufwand:** 2 Stunden  
**Impact:** Schutz vor CSRF-Angriffen

---

## 📋 10. Priorisierte To-Do-Liste

### 🔴 Hoch (Sofort umsetzen):

1. **Request Body Size Limits** (15 Min)
   - Verhindert DoS durch große Payloads
   - Einfache Konfiguration

2. **Database Query Timeouts** (30 Min)
   - Verhindert hängende Queries
   - PostgreSQL statement_timeout

### 🟡 Mittel (Nächste Sprint):

3. **API Key Rotation Strategy** (2-3 Std)
   - Grace Period für Key-Rotation
   - Automatische Invalidation

4. **Tenant-spezifisches Rate Limiting** (2-3 Std)
   - Faireres Rate Limiting
   - Konfigurierbar pro Tenant

5. **Database Connection Retry** (1 Std)
   - Resilienter App-Start
   - Exponential Backoff

6. **CSRF Protection** (2 Std)
   - Schutz vor CSRF-Angriffen
   - Nur für Browser-Requests

7. **Prometheus Metrics Export** (2-3 Std)
   - Integration mit Monitoring-Stack
   - Standard-Format

### 🟢 Niedrig (Backlog):

8. **API Key Expiration Tracking** (1 Std)
9. **Health Check Erweiterung** (1-2 Std)
10. **Webhook Retry Strategy** (3-4 Std)
11. **Graceful Degradation** (4-6 Std)
12. **Slow Query Logging** (30 Min)
13. **Request ID Tracking** (1 Std)

---

## ✅ Zusammenfassung

Die Sicherheitsarchitektur von `payments.mojo` ist **solide und production-ready**. Die vorgeschlagenen Verbesserungen sind **gezielt und ohne Overkill** - sie erhöhen die Resilienz ohne unnötige Komplexität.

### Top 3 Quick Wins (Sofort umsetzbar):

1. **Request Body Size Limits** - 15 Minuten, hoher Impact
2. **Database Query Timeouts** - 30 Minuten, hoher Impact
3. **Database Connection Retry** - 1 Stunde, mittlerer Impact

### Gesamtaufwand für alle Hoch-Priorität Items:

- **~2 Stunden** für alle kritischen Verbesserungen
- **~10-15 Stunden** für alle mittel-priorisierten Items
- **~8-10 Stunden** für niedrig-priorisierte Items

### Empfehlung:

1. **Sofort:** Request Body Limits + Query Timeouts
2. **Nächster Sprint:** API Key Rotation + Tenant Rate Limiting + CSRF
3. **Backlog:** Monitoring-Erweiterungen + Graceful Degradation

---

**Letzte Aktualisierung:** 2025-01-27  
**Nächste Review:** Nach Implementierung der Hoch-Priorität Items




