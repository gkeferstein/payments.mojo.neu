# DSGVO Integration mit accounts.mojo

## 📋 Übersicht

Die DSGVO-Features (Recht auf Auskunft, Löschung, Datenübertragbarkeit) sind bereits in **accounts.mojo** implementiert. Diese Dokumentation beschreibt, wie **payments.mojo** mit accounts.mojo integriert wird, um eine vollständige DSGVO-Compliance zu gewährleisten.

**Status**: 🔄 Integration geplant  
**Letzte Aktualisierung**: 2024-12-30

---

## 🏗️ Architektur

### Datenfluss für DSGVO-Anfragen

```mermaid
sequenceDiagram
    participant U as User
    participant ACC as accounts.mojo
    participant PAY as payments.mojo
    participant KON as kontakte.mojo
    
    U->>ACC: DSGVO Export anfordern
    ACC->>ACC: Erstelle DataRequest (pending)
    ACC->>PAY: GET /api/internal/gdpr/export/:customerId
    PAY->>PAY: Sammle alle Daten (Orders, Payments, Invoices)
    PAY-->>ACC: JSON Export
    ACC->>KON: GET /api/v1/me/consents?clerkUserId=xxx
    KON-->>ACC: Consents
    ACC->>ACC: Kombiniere alle Daten
    ACC->>ACC: Generiere ZIP/PDF
    ACC->>ACC: Update DataRequest (completed)
    U->>ACC: Download Export
```

### Datenfluss für Löschung

```mermaid
sequenceDiagram
    participant U as User
    participant ACC as accounts.mojo
    participant PAY as payments.mojo
    participant KON as kontakte.mojo
    
    U->>ACC: Löschung anfordern
    ACC->>ACC: Erstelle DataRequest (pending)
    ACC->>PAY: POST /api/internal/gdpr/anonymize/:customerId
    PAY->>PAY: Anonymisiere Customer-Daten
    PAY->>PAY: Behalte GoBD-relevante Daten (Invoices)
    PAY-->>ACC: Anonymisierung abgeschlossen
    ACC->>KON: DELETE /api/v1/me?clerkUserId=xxx
    KON-->>ACC: Löschung abgeschlossen
    ACC->>ACC: Update DataRequest (completed)
```

---

## 🔌 Integration: payments.mojo → accounts.mojo

### 1. Internal API Endpoints in payments.mojo

payments.mojo muss folgende **Internal API Endpoints** bereitstellen, die von accounts.mojo aufgerufen werden:

#### GET `/api/internal/gdpr/export/:customerId`

**Zweck**: Export aller payments.mojo-Daten für einen Kunden

**Authentifizierung**: `X-Internal-Token` Header (muss mit `SERVICE_API_KEY` in accounts.mojo übereinstimmen)

**Response**:
```json
{
  "customer": {
    "id": "uuid",
    "email": "customer@example.com",
    "name": "Max Mustermann",
    "created_at": "2024-01-01T00:00:00Z"
  },
  "orders": [
    {
      "id": "uuid",
      "order_number": "ORD-001",
      "status": "paid",
      "total": 100.00,
      "currency": "EUR",
      "created_at": "2024-01-01T00:00:00Z",
      "items": [...]
    }
  ],
  "payments": [
    {
      "id": "uuid",
      "order_id": "uuid",
      "amount": 100.00,
      "status": "succeeded",
      "provider": "stripe",
      "created_at": "2024-01-01T00:00:00Z"
    }
  ],
  "invoices": [
    {
      "id": "uuid",
      "invoice_number": "INV-001",
      "order_id": "uuid",
      "status": "paid",
      "total": 100.00,
      "issued_at": "2024-01-01T00:00:00Z",
      "pdf_url": "https://..."
    }
  ]
}
```

**Implementierung**: `src/api/internal/gdpr/gdpr.controller.ts`

---

#### POST `/api/internal/gdpr/anonymize/:customerId`

**Zweck**: Anonymisierung von Kundendaten (Right to be Forgotten)

**Authentifizierung**: `X-Internal-Token` Header

**Request Body**:
```json
{
  "reason": "DSGVO deletion request",
  "request_id": "uuid-from-accounts-mojo"
}
```

**Response**:
```json
{
  "success": true,
  "customer_id": "uuid",
  "anonymized_at": "2024-01-01T00:00:00Z",
  "anonymized_fields": ["email", "name", "phone", "address"],
  "preserved_data": {
    "orders_count": 5,
    "payments_count": 5,
    "invoices_count": 5,
    "reason": "GoBD Aufbewahrungspflicht (10 Jahre)"
  }
}
```

**Anonymisierungs-Regeln**:
- ✅ **Anonymisieren**: `email`, `name`, `phone`, `address_line1`, `address_line2`, `city`, `postal_code`
- ❌ **Behalten** (GoBD): `order_id`, `payment_id`, `invoice_id`, `amounts`, `dates`, `invoice_number`
- **Format**: `email` → `anonymized-{hash}@deleted.local`, `name` → `[Anonymisiert]`

**Implementierung**: `src/api/internal/gdpr/gdpr.controller.ts`

---

#### GET `/api/internal/gdpr/data-portability/:customerId?format=json|csv|xml`

**Zweck**: Datenübertragbarkeit (Art. 20 DSGVO) - maschinenlesbares Format

**Authentifizierung**: `X-Internal-Token` Header

**Query Parameters**:
- `format`: `json` (default), `csv`, `xml`

**Response**: Je nach Format unterschiedlich
- `json`: Wie `/export` Endpoint
- `csv`: CSV-Format mit allen Daten
- `xml`: XML-Format für DATEV/Steuerberater

**Implementierung**: `src/api/internal/gdpr/gdpr.controller.ts`

---

### 2. Customer-ID Mapping

**Problem**: accounts.mojo nutzt `clerkUserId`, payments.mojo nutzt `customer_id` (UUID)

**Lösung**: Mapping über Email oder explizite Verknüpfung

**Option A: Email-basiert** (einfacher)
- accounts.mojo sendet `clerkUserId` + `email`
- payments.mojo findet Customer über `email`
- ✅ Einfach zu implementieren
- ⚠️ Problem: Email kann sich ändern

**Option B: Explizite Verknüpfung** (robuster)
- Neue Tabelle: `customer_clerk_mapping`
- Speichert: `customer_id` ↔ `clerk_user_id`
- ✅ Robuster
- ⚠️ Erfordert Migration

**Empfehlung**: **Option B** für Production, **Option A** für MVP

---

### 3. Integration in accounts.mojo

accounts.mojo muss erweitert werden, um payments.mojo-Daten zu inkludieren:

**Datei**: `apps/api/src/services/data-export.service.ts` (neu)

```typescript
import { paymentsClient } from '../clients/payments.js';

export async function processDataExport(dataRequestId: string, userId: string, clerkUserId: string) {
  // 1. Hole payments.mojo Daten
  const paymentsData = await paymentsClient.getGdprExport(clerkUserId);
  
  // 2. Hole kontakte.mojo Consents
  const consents = await crmClient.getConsents(clerkUserId);
  
  // 3. Kombiniere alle Daten
  const exportData = {
    account: { /* accounts.mojo Daten */ },
    payments: paymentsData,
    consents: consents,
    exported_at: new Date().toISOString()
  };
  
  // 4. Generiere ZIP/PDF
  const zipFile = await generateExportZip(exportData);
  
  // 5. Update DataRequest
  await prisma.dataRequest.update({
    where: { id: dataRequestId },
    data: { 
      status: 'completed',
      downloadUrl: zipFile.url,
      completedAt: new Date()
    }
  });
}
```

---

## 📊 Datenbank-Erweiterungen

### Migration: Customer-Clerk Mapping

```typescript
// src/infrastructure/database/migrations/XXX_create_customer_clerk_mapping.ts

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('customer_clerk_mapping', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('customer_id').references('id').inTable('customers').onDelete('CASCADE');
    table.string('clerk_user_id', 255).notNullable().unique();
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());
    
    table.index('clerk_user_id', 'idx_customer_clerk_user_id');
    table.index('customer_id', 'idx_customer_clerk_customer_id');
  });
}
```

### Migration: Customer Anonymisierung

```typescript
// src/infrastructure/database/migrations/XXX_add_customer_anonymization.ts

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('customers', (table) => {
    table.boolean('anonymized').defaultTo(false);
    table.timestamp('anonymized_at');
    table.string('anonymization_reason', 500);
    table.string('anonymization_request_id', 100); // Reference to accounts.mojo DataRequest
  });
  
  await knex.schema.alterTable('customers', (table) => {
    table.index('anonymized', 'idx_customers_anonymized');
    table.index('anonymized_at', 'idx_customers_anonymized_at');
  });
}
```

---

## 🔐 Authentifizierung

### Service-to-Service Auth

**accounts.mojo** → **payments.mojo**:
- Header: `X-Internal-Token: <SERVICE_API_KEY>`
- `SERVICE_API_KEY` muss in beiden Services konfiguriert sein
- Middleware: `src/api/middleware/service-auth.middleware.ts` (bereits vorhanden)

**Konfiguration**:
```env
# accounts.mojo/.env
PAYMENTS_API_KEY=shared_secret_key_123

# payments.mojo/.env
SERVICE_API_KEY=shared_secret_key_123
```

---

## 🚀 Implementierungsplan

### Phase 1: Basis-Integration (MVP)
1. ✅ Customer-Clerk Mapping Tabelle erstellen
2. ✅ Anonymisierungs-Felder zu `customers` Tabelle hinzufügen
3. ✅ Internal API Endpoint: `/api/internal/gdpr/export/:customerId`
4. ✅ Internal API Endpoint: `/api/internal/gdpr/anonymize/:customerId`
5. ✅ Service-Auth Middleware testen

### Phase 2: Vollständige Integration
1. ✅ Data-Portability Endpoint (`/api/internal/gdpr/data-portability/:customerId`)
2. ✅ Export-Formate (JSON, CSV, XML)
3. ✅ Integration in accounts.mojo Data-Export-Service
4. ✅ Testing: End-to-End DSGVO-Flows

### Phase 3: Automatisierung
1. ✅ Background-Job für Data-Export in accounts.mojo
2. ✅ Background-Job für Anonymisierung (mit Delay)
3. ✅ Email-Benachrichtigungen
4. ✅ Audit-Logging für alle DSGVO-Aktionen

---

## 📝 API-Spezifikation

### payments.mojo Internal API

#### GET `/api/internal/gdpr/export/:customerId`

**Headers**:
```
X-Internal-Token: <SERVICE_API_KEY>
```

**Response** (200 OK):
```json
{
  "customer": { ... },
  "orders": [ ... ],
  "payments": [ ... ],
  "invoices": [ ... ],
  "exported_at": "2024-01-01T00:00:00Z"
}
```

---

#### POST `/api/internal/gdpr/anonymize/:customerId`

**Headers**:
```
X-Internal-Token: <SERVICE_API_KEY>
Content-Type: application/json
```

**Request Body**:
```json
{
  "reason": "DSGVO deletion request",
  "request_id": "uuid-from-accounts-mojo"
}
```

**Response** (200 OK):
```json
{
  "success": true,
  "customer_id": "uuid",
  "anonymized_at": "2024-01-01T00:00:00Z",
  "anonymized_fields": ["email", "name", "phone", "address"],
  "preserved_data": {
    "orders_count": 5,
    "payments_count": 5,
    "invoices_count": 5
  }
}
```

---

#### GET `/api/internal/gdpr/data-portability/:customerId?format=json`

**Headers**:
```
X-Internal-Token: <SERVICE_API_KEY>
```

**Query Parameters**:
- `format`: `json` (default), `csv`, `xml`

**Response** (200 OK):
- `format=json`: JSON-Objekt (wie `/export`)
- `format=csv`: CSV-String
- `format=xml`: XML-String

---

## ✅ Checkliste

### payments.mojo
- [ ] Customer-Clerk Mapping Tabelle
- [ ] Anonymisierungs-Felder in `customers` Tabelle
- [ ] Internal API Endpoint: `/api/internal/gdpr/export/:customerId`
- [ ] Internal API Endpoint: `/api/internal/gdpr/anonymize/:customerId`
- [ ] Internal API Endpoint: `/api/internal/gdpr/data-portability/:customerId`
- [ ] Service-Auth Middleware konfiguriert
- [ ] Anonymisierungs-Logik implementiert
- [ ] Export-Formate (JSON, CSV, XML)
- [ ] Audit-Logging für DSGVO-Aktionen
- [ ] Tests für alle Endpoints

### accounts.mojo
- [ ] payments.mojo Client erweitert (GDPR-Methoden)
- [ ] Data-Export-Service erweitert (payments.mojo Integration)
- [ ] Data-Deletion-Service erweitert (payments.mojo Integration)
- [ ] Background-Jobs für Export/Deletion
- [ ] Email-Benachrichtigungen
- [ ] End-to-End Tests

---

## 🔗 Referenzen

- [accounts.mojo DSGVO Implementation](../accounts.mojo/apps/api/src/routes/data.ts)
- [payments.mojo Service-Auth Middleware](../payments.mojo/src/api/middleware/service-auth.middleware.ts)
- [MOJO Ökosystem Architektur](../../MOJO_ECOSYSTEM.md)



