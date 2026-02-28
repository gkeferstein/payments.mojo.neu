# Multitenancy Isolation

## Überblick

Das Payment Hub System unterstützt Multi-Tenancy mit **drei Ebenen**:
1. **User** (Einzelperson)
2. **Tenant** (Organisation mit Clerk Org)
3. **Platform Owner** (System-Administrator)

Alle Authentifizierung läuft über **`auth.mojo`** (siehe [AUTHENTICATION_ARCHITECTURE.md](./AUTHENTICATION_ARCHITECTURE.md)).

Dieses Dokument beschreibt die Architektur und Sicherheitsmaßnahmen für Tenant-Isolation.

## Architektur

### Drei-Ebenen System

**Siehe:** [AUTHENTICATION_ARCHITECTURE.md](./AUTHENTICATION_ARCHITECTURE.md) für Details zu den drei Ebenen.

### Tenant-Modell

- **Tenants**: Jeder Händler ist ein eigener Tenant mit eindeutiger ID
- **Tenant API Keys**: Jeder Tenant hat eigene API Keys (Präfix: `tk_`) für Authentifizierung
- **Stripe Connect**: Jeder Tenant hat ein eigenes Stripe Connected Account
- **Daten-Isolation**: Payments, Orders und Ledger-Einträge sind mit `tenant_id` verknüpft
- **Platform Owner**: Kann alle Tenants sehen (explizite `isPlatformAdmin` Flag)

### Datenmodell

```
tenants
  ├── id (CUID)
  ├── name
  ├── stripe_connected_account_id
  ├── platform_fee_percent
  ├── status (pending | active | restricted)
  └── metadata

payments
  ├── id
  ├── tenant_id (FK → tenants.id)
  ├── order_id
  ├── amount
  └── ...

tenant_api_keys
  ├── id
  ├── tenant_id (FK → tenants.id)
  ├── key_hash
  └── ...
```

## Authentifizierung

**Hauptdokumentation:** [AUTHENTICATION_ARCHITECTURE.md](./AUTHENTICATION_ARCHITECTURE.md)

### JWT Token (auth.mojo)

**Standard-Authentifizierung** für alle Frontend-Requests:

```
Authorization: Bearer <jwt_token>
X-Tenant-Id: <tenant_id>  # Optional: Für Tenant-Kontext
```

**Middleware**: `authenticate` (in `src/api/middleware/auth.middleware.ts`) verifiziert Token über `auth.mojo` und setzt:
- `req.user`: User-Informationen
- `req.tenants`: Liste aller Tenants des Users
- `req.activeTenant`: Aktiver Tenant
- `req.isPlatformAdmin`: Explizite Platform Owner Flag
- `req.tenant`: Tenant-Kontext (aus `X-Tenant-Id` oder `activeTenant`)

### Tenant API Keys

Tenants authentifizieren sich mit Tenant API Keys (für API-Zugriff):

```
Authorization: Bearer tk_<tenant_api_key>
```

**Middleware**: `authenticateTenantApiKey` validiert den API Key und setzt `req.tenantId`.

### Standard API Keys

Standard API Keys (ohne `tk_` Präfix) werden für administrative Zugriffe verwendet und haben Zugriff auf alle Tenants (nur für Platform Admins).

## Daten-Isolation

### Automatische Filterung

Wenn ein Request mit Tenant API Key authentifiziert ist, sollte automatisch nach `tenant_id` gefiltert werden:

```typescript
// Beispiel: Payment-Abfrage mit Tenant-Isolation
const tenantId = (req as any).tenantId;
const payments = await paymentService.getPaymentsByTenantId(tenantId);
```

### Aktuelle Implementierung

**WICHTIG**: Die aktuelle Implementierung filtert noch nicht automatisch nach Tenant. Dies muss in folgenden Bereichen implementiert werden:

1. **Payment Endpoints**: `/api/v1/payments/*`
   - `GET /api/v1/payments` - Liste aller Payments
   - `GET /api/v1/payments/:id` - Einzelnes Payment
   - `GET /api/v1/payments/order/:orderId` - Payments für Order

2. **Order Endpoints**: `/api/v1/orders/*`
   - Orders haben aktuell kein `tenant_id` Feld (nur Payments)
   - Sollte für vollständige Isolation hinzugefügt werden

3. **Ledger Endpoints**: `/api/v1/ledger/*`
   - Ledger-Einträge haben `tenant_id` und sollten gefiltert werden

### Empfohlene Implementierung

#### 1. Tenant-Isolation Middleware

```typescript
// src/api/middleware/tenant-isolation.middleware.ts
export function enforceTenantIsolation(req: Request, res: Response, next: NextFunction): void {
  const tenantId = (req as any).tenantId;
  
  if (tenantId) {
    // Set tenant filter for all queries
    (req as any).tenantFilter = { tenant_id: tenantId };
  }
  
  next();
}
```

#### 2. Service-Layer Filterung

```typescript
// In payment.service.ts
async getPaymentsByTenantId(tenantId: string, limit?: number): Promise<Payment[]> {
  return await paymentRepository.findByTenantId(tenantId, limit);
}

async getPaymentById(paymentId: string, tenantId?: string): Promise<Payment | null> {
  const payment = await paymentRepository.findById(paymentId);
  
  // Enforce tenant isolation if tenantId is provided
  if (tenantId && payment?.tenant_id !== tenantId) {
    throw new NotFoundError(...);
  }
  
  return payment;
}
```

## Sicherheitsrichtlinien

### 1. Tenant API Key Validierung

- ✅ API Keys werden gehasht gespeichert (SHA-256)
- ✅ Nur aktive Tenants können sich authentifizieren
- ✅ Tenant Status wird bei jeder Authentifizierung geprüft

### 2. Datenzugriff

- ⚠️ **Aktuell**: Keine automatische Tenant-Filterung in Payment/Order Endpoints
- ✅ **Stripe Connect**: Payments werden mit korrektem `tenant_id` erstellt
- ✅ **Ledger**: Ledger-Einträge sind mit `tenant_id` verknüpft

### 3. Foreign Key Constraints

- ✅ `payments.tenant_id` → `tenants.id` (CASCADE on delete)
- ✅ `tenant_api_keys.tenant_id` → `tenants.id` (CASCADE on delete)

## Best Practices

### 1. Immer Tenant-Kontext prüfen

```typescript
// ❌ FALSCH: Keine Tenant-Prüfung
const payment = await paymentService.getPaymentById(paymentId);

// ✅ RICHTIG: Tenant-Kontext prüfen
const tenantId = (req as any).tenantId;
const payment = await paymentService.getPaymentById(paymentId, tenantId);
if (payment?.tenant_id !== tenantId) {
  throw new NotFoundError(...);
}
```

### 2. Tenant-Isolation in Services

```typescript
// Service-Methoden sollten tenantId als optionalen Parameter akzeptieren
async getPayments(tenantId?: string, limit?: number): Promise<Payment[]> {
  if (tenantId) {
    return await this.repository.findByTenantId(tenantId, limit);
  }
  return await this.repository.findAll(limit);
}
```

### 3. Audit-Logging

Alle Tenant-Operationen sollten im Audit-Log erfasst werden:

```typescript
await auditLogService.log({
  entity_type: 'payment',
  entity_id: paymentId,
  action: 'read',
  changed_by: `tenant:${tenantId}`,
  metadata: { tenant_id: tenantId },
});
```

## Offene Punkte

1. **Order Tenant-Isolation**: Orders haben aktuell kein `tenant_id` Feld
   - Migration erforderlich: `ALTER TABLE orders ADD COLUMN tenant_id TEXT REFERENCES tenants(id)`
   - Service-Layer muss angepasst werden

2. **Automatische Filterung**: Payment/Order Endpoints filtern noch nicht automatisch nach Tenant
   - Middleware für automatische Filterung implementieren
   - Service-Methoden erweitern um Tenant-Parameter

3. **Tenant-Isolation Tests**: Integration Tests für Tenant-Isolation fehlen
   - Tests für: Tenant kann nur eigene Daten sehen
   - Tests für: Tenant kann nicht auf andere Tenant-Daten zugreifen

## Migration zu vollständiger Isolation

### Schritt 1: Order Tenant-Isolation

```sql
-- Migration: Add tenant_id to orders
ALTER TABLE orders ADD COLUMN tenant_id TEXT REFERENCES tenants(id) ON DELETE CASCADE;
CREATE INDEX idx_orders_tenant_id ON orders(tenant_id);
```

### Schritt 2: Service-Layer Anpassungen

- Payment Service: Alle Methoden um `tenantId` Parameter erweitern
- Order Service: `tenant_id` bei Order-Erstellung setzen
- Ledger Service: Bereits implementiert ✅

### Schritt 3: Controller Anpassungen

- Payment Controller: Tenant-Kontext aus Request extrahieren
- Order Controller: Tenant-Kontext aus Request extrahieren
- Middleware: Automatische Filterung implementieren

## Zusammenfassung

- ✅ **Stripe Connect**: Vollständig tenant-isoliert
- ✅ **Ledger**: Vollständig tenant-isoliert
- ⚠️ **Payments**: Tenant-ID vorhanden, aber keine automatische Filterung
- ❌ **Orders**: Kein `tenant_id` Feld vorhanden

**Nächste Schritte**: Order Tenant-Isolation implementieren und automatische Filterung in Payment/Order Endpoints.




