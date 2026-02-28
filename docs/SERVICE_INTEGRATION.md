# Service-to-Service Integration

payments.mojo bietet Schnittstellen für andere MOJO Services, insbesondere **accounts.mojo** (Kundenportal).

## Architektur

```
┌──────────────────┐         ┌──────────────────┐         ┌──────────────────┐
│  accounts.mojo   │ ──API──▶│  payments.mojo   │──Stripe▶│     Stripe       │
│ (Kundenportal)   │         │    (Billing)     │         │                  │
└────────┬─────────┘         └────────┬─────────┘         └──────────────────┘
         │                            │
         │◀─────── Webhooks ──────────┘
         │
┌────────▼─────────┐
│  kontakte.mojo   │
│   (CRM/SSOT)     │
└──────────────────┘
```

## API Endpoints für externe Services

### `/me/*` Endpoints

Self-Service Endpoints für das Kundenportal. Ermöglichen Nutzern, ihre eigenen Billing-Daten einzusehen.

| Endpoint | Methode | Beschreibung |
|----------|---------|--------------|
| `/api/v1/me/subscription` | GET | Aktuelles Abo abrufen |
| `/api/v1/me/invoices` | GET | Eigene Rechnungen auflisten |
| `/api/v1/me/entitlements` | GET | Eigene Berechtigungen auflisten |
| `/api/v1/me/billing-portal-session` | POST | Stripe Billing Portal URL erstellen |
| `/api/v1/me/payments-status` | GET | Stripe Connect Status abrufen |
| `/api/v1/me/revenue-summary` | GET | Revenue-Zusammenfassung abrufen |

### Authentifizierung

```http
Authorization: Bearer <SERVICE_API_KEY>
X-Service-Name: accounts.mojo
```

Der `SERVICE_API_KEY` muss in beiden Services identisch konfiguriert sein:
- **payments.mojo:** `SERVICE_API_KEY=xxx`
- **accounts.mojo:** `PAYMENTS_API_KEY=xxx`

### Request/Response Formate

#### GET /api/v1/me/subscription

```http
GET /api/v1/me/subscription?userId=user_123&tenantId=tenant_456
Authorization: Bearer <SERVICE_API_KEY>
```

**Response:**
```json
{
  "id": "sub_xxx",
  "status": "active",
  "planId": "price_xxx",
  "planName": "MOJO Premium",
  "currentPeriodStart": "2024-12-01T00:00:00.000Z",
  "currentPeriodEnd": "2025-01-01T00:00:00.000Z",
  "cancelAtPeriodEnd": false
}
```

Status kann sein: `active`, `canceled`, `past_due`, `unpaid`, `trialing`, `incomplete`, `none`

#### GET /api/v1/me/invoices

```http
GET /api/v1/me/invoices?userId=user_123&tenantId=tenant_456
Authorization: Bearer <SERVICE_API_KEY>
```

**Response:**
```json
[
  {
    "id": "inv_xxx",
    "number": "INV-2024-001",
    "status": "paid",
    "amount": 9900,
    "currency": "EUR",
    "createdAt": "2024-12-01T10:00:00.000Z",
    "pdfUrl": "/api/v1/invoices/inv_xxx/pdf"
  }
]
```

#### GET /api/v1/me/entitlements

```http
GET /api/v1/me/entitlements?userId=user_123&tenantId=tenant_456
Authorization: Bearer <SERVICE_API_KEY>
```

**Response:**
```json
[
  {
    "id": "ent_xxx",
    "type": "course_access",
    "resourceId": "course_101",
    "resourceName": "MOJO Grundlagen",
    "expiresAt": null,
    "metadata": { "enrolled": true }
  }
]
```

#### POST /api/v1/me/billing-portal-session

```http
POST /api/v1/me/billing-portal-session
Authorization: Bearer <SERVICE_API_KEY>
Content-Type: application/json

{
  "userId": "user_123",
  "tenantId": "tenant_456",
  "returnUrl": "https://accounts.mojo-institut.de/membership"
}
```

**Response:**
```json
{
  "url": "https://billing.stripe.com/session/xxx",
  "expiresAt": "2024-12-29T10:00:00.000Z"
}
```

#### GET /api/v1/me/payments-status

Zeigt den Stripe Connect Status für einen User/Tenant. Wird von accounts.mojo verwendet, um den Zahlungs-Setup-Status anzuzeigen.

```http
GET /api/v1/me/payments-status?clerkUserId=user_123&tenantId=tenant_456
Authorization: Bearer <SERVICE_API_KEY>
```

**Response:**
```json
{
  "hasStripeConnect": true,
  "onboardingStatus": "active",
  "canReceivePayments": true,
  "setupUrl": "https://payments.mojo-institut.de/tenants/tenant_456/onboard",
  "stripeAccountId": "acct_xxx",
  "tenantId": "tenant_456"
}
```

**onboardingStatus** kann sein: `pending`, `onboarding`, `active`, `restricted`

#### GET /api/v1/me/revenue-summary

Zeigt eine Revenue-Zusammenfassung für einen Tenant. Wird von accounts.mojo verwendet, um Einnahmen-Übersicht anzuzeigen.

```http
GET /api/v1/me/revenue-summary?userId=user_123&tenantId=tenant_456
Authorization: Bearer <SERVICE_API_KEY>
```

**Response:**
```json
{
  "totalRevenue": 12345.67,
  "totalPayments": 42,
  "platformFeesPaid": 481.48,
  "lastPaymentDate": "2024-12-28T10:00:00.000Z",
  "monthlyRevenue": [1000, 1200, 1500, 1800, 2000, 2200, 2400, 2600, 2800, 3000, 3200, 3400]
}
```

**monthlyRevenue** ist ein Array der letzten 12 Monate (ältester Monat zuerst).

## Webhooks zu accounts.mojo

payments.mojo sendet Webhooks bei wichtigen Billing-Events.

### Konfiguration

```bash
# payments.mojo .env
WEBHOOK_URL_ACCOUNTS=https://accounts.mojo-institut.de/api/v1/webhooks/payments
WEBHOOK_SECRET_ACCOUNTS=xxx  # Für HMAC-Signatur
```

### Webhook Events

| Event | Beschreibung |
|-------|--------------|
| `subscription.created` | Neues Abo angelegt |
| `subscription.updated` | Abo geändert (Plan, Status) |
| `subscription.cancelled` | Abo gekündigt |
| `payment.succeeded` | Zahlung erfolgreich |
| `payment.failed` | Zahlung fehlgeschlagen |
| `entitlement.granted` | Berechtigung erteilt |
| `entitlement.revoked` | Berechtigung entzogen |
| `tenant.stripe_connect.status_changed` | Stripe Connect Status geändert |

### Webhook Payload

#### tenant.stripe_connect.status_changed

```json
{
  "event": "tenant.stripe_connect.status_changed",
  "timestamp": "2024-12-28T10:00:00.000Z",
  "data": {
    "clerkUserId": "user_123",
    "tenantId": "tenant_456",
    "oldStatus": "pending",
    "newStatus": "active",
    "canReceivePayments": true
  }
}
```

### Webhook Payload (Beispiel: subscription.updated)

```json
{
  "event": "subscription.updated",
  "timestamp": "2024-12-28T10:00:00.000Z",
  "data": {
    "userId": "user_123",
    "tenantId": "tenant_456",
    "subscription": {
      "id": "sub_xxx",
      "status": "active",
      "planId": "price_xxx"
    }
  }
}
```

### Signatur-Validierung

```http
X-Webhook-Signature: <HMAC-SHA256>
X-Webhook-Event: subscription.updated
X-Webhook-Timestamp: 2024-12-28T10:00:00.000Z
```

Die Signatur wird berechnet als:
```
HMAC-SHA256(JSON.stringify(payload), WEBHOOK_SECRET_ACCOUNTS)
```

## Environment-Variablen

### payments.mojo

```bash
# Service-to-Service Auth
SERVICE_API_KEY=xxx

# Webhooks zu accounts.mojo
WEBHOOK_URL_ACCOUNTS=https://accounts.mojo-institut.de/api/v1/webhooks/payments
WEBHOOK_SECRET_ACCOUNTS=xxx
WEBHOOK_TIMEOUT_MS=5000
WEBHOOK_RETRIES=3
```

### accounts.mojo

```bash
# Payments API
PAYMENTS_API_URL=https://payments.mojo-institut.de/api/v1
PAYMENTS_API_KEY=xxx  # = SERVICE_API_KEY in payments.mojo

# Webhook-Empfang
WEBHOOK_SECRET_PAYMENTS=xxx  # = WEBHOOK_SECRET_ACCOUNTS in payments.mojo
```

## Troubleshooting

### 401 Unauthorized

- Prüfe, ob `SERVICE_API_KEY` in payments.mojo gesetzt ist
- Prüfe, ob `PAYMENTS_API_KEY` in accounts.mojo identisch ist
- Stelle sicher, dass der Header `Authorization: Bearer <key>` korrekt ist

### Webhooks kommen nicht an

1. Prüfe `WEBHOOK_URL_ACCOUNTS` in payments.mojo
2. Prüfe, ob accounts.mojo den Webhook-Endpoint hat (`/api/v1/webhooks/payments`)
3. Prüfe die Logs: `docker compose logs -f backend | grep webhook`

### Mock-Modus

Für lokale Entwicklung ohne externe Services:

```bash
# accounts.mojo
MOCK_EXTERNAL_SERVICES=true
```

Im Mock-Modus werden Testdaten zurückgegeben, keine echten API-Calls gemacht.




