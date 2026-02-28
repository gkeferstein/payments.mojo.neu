# 📱 App Payment Architecture - payments.mojo

**Datum:** 2025-01-27  
**Status:** ✅ **App-Ready**

---

## 🎯 Übersicht

Die Architektur ist jetzt **vollständig vorbereitet** für die Handy-App. Die App kann Orders erstellen, Payment Intents generieren und Zahlungen über Stripe Connect abwickeln - alles in einem optimierten Flow.

---

## 🔄 Zahlungsfluss für die App

### Flow: Order + Payment Intent (1 API-Call)

```
┌─────────────────────────────────────────────────────────────┐
│                    Mobile App                                │
│  - Kunde anlegen (optional)                                  │
│  - Produkte zusammenstellen                                  │
│  - Bestellung aufgeben                                       │
└────────────────────┬────────────────────────────────────────┘
                     │
                     │ POST /api/v1/orders/with-payment-intent
                     │ {
                     │   "source": "mobile_app",
                     │   "source_order_id": "app-123",
                     │   "items": [...],
                     │   "payment_method": "terminal" | "online"
                     │ }
                     ▼
┌─────────────────────────────────────────────────────────────┐
│              payments.mojo Backend                            │
│  1. Erstellt Order                                            │
│  2. Erstellt Payment Intent (Stripe Connect)                 │
│  3. Speichert Payment in DB                                   │
│  4. Gibt Order + Payment Intent zurück                        │
└────────────────────┬────────────────────────────────────────┘
                     │
                     │ Response: { order, payment, payment_intent }
                     ▼
┌─────────────────────────────────────────────────────────────┐
│                    Mobile App                                │
│  Terminal:                                                    │
│  - Initialisiert Terminal SDK                                │
│  - Sammelt Zahlung (Tap-to-Pay / Kartenleser)               │
│                                                              │
│  Online (später):                                            │
│  - Verwendet Stripe Elements SDK                             │
│  - Sammelt Zahlung                                           │
└────────────────────┬────────────────────────────────────────┘
                     │
                     │ Zahlung erfolgreich
                     ▼
┌─────────────────────────────────────────────────────────────┐
│              Stripe Webhook                                   │
│  payment_intent.succeeded                                    │
└────────────────────┬────────────────────────────────────────┘
                     │
                     │ POST /api/v1/webhooks/stripe
                     ▼
┌─────────────────────────────────────────────────────────────┐
│              payments.mojo Backend                            │
│  - Aktualisiert Payment Status = succeeded                   │
│  - Aktualisiert Order Status = paid                          │
│  - Finalisiert Invoice                                       │
└─────────────────────────────────────────────────────────────┘
```

---

## 📋 API-Endpoints für die App

### 1. Order + Payment Intent erstellen (HAUPT-ENDPOINT)

**Endpoint:** `POST /api/v1/orders/with-payment-intent`

**Zweck:** Order und Payment Intent in einem Schritt erstellen

**Request:**
```json
{
  "source": "mobile_app",
  "source_order_id": "app-order-123",
  "customer_id": "uuid-optional",
  "items": [
    {
      "name": "Produkt 1",
      "quantity": 2,
      "unit_price": 10.00,
      "tax_rate": 19
    }
  ],
  "currency": "EUR",
  "payment_method": "terminal", // "terminal" | "online"
  "location_id": "loc_xxx", // Optional für Terminal
  "reader_id": "tmr_xxx" // Optional für Terminal
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "order": {
      "id": "order-uuid",
      "status": "pending",
      "grand_total": 23.80,
      "currency": "EUR",
      "items": [...]
    },
    "payment": {
      "id": "payment-uuid",
      "status": "pending",
      "amount": 23.80
    },
    "payment_intent": {
      "payment_intent_id": "pi_xxx",
      "client_secret": "pi_xxx_secret_xxx",
      "connection_token": "tok_xxx", // Nur für Terminal
      "expires_at": 1234567890 // Nur für Terminal
    }
  }
}
```

**Status:** ✅ **Implementiert**

---

### 2. Kunde anlegen (optional)

**Endpoint:** `POST /api/v1/customers`

**Zweck:** Kunde für die Order anlegen (wenn noch nicht vorhanden)

**Request:**
```json
{
  "email": "kunde@example.com",
  "name": "Max Mustermann",
  "first_name": "Max",
  "last_name": "Mustermann",
  "phone": "+49 123 456789",
  "address_line1": "Musterstraße 1",
  "city": "Berlin",
  "postal_code": "12345",
  "country": "DE"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "customer-uuid",
    "email": "kunde@example.com",
    "name": "Max Mustermann",
    ...
  }
}
```

**Status:** ✅ **Bereits vorhanden**

---

### 3. Payment Status abrufen

**Endpoint:** `GET /api/v1/payments/:id`

**Zweck:** Payment-Status nach Zahlung prüfen

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "payment-uuid",
    "status": "succeeded",
    "amount": 23.80,
    "currency": "EUR",
    "provider": "stripe",
    "completed_at": "2025-01-27T12:00:00Z"
  }
}
```

**Status:** ✅ **Bereits vorhanden**

---

### 4. Terminal Connection Token (optional)

**Endpoint:** `POST /api/v1/terminal/connection-token`

**Zweck:** Connection Token für Terminal SDK (falls separat benötigt)

**Request:**
```json
{
  "location_id": "loc_xxx" // Optional
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "secret": "tok_xxx",
    "expires_at": 1234567890
  }
}
```

**Status:** ✅ **Bereits vorhanden**

---

## 🔧 Zahlungsarten

### 1. Terminal / Tap-to-Pay (JETZT)

**Payment Method:** `"terminal"`

**Flow:**
1. App ruft `POST /api/v1/orders/with-payment-intent` mit `payment_method: "terminal"`
2. Backend erstellt Terminal Payment Intent (Stripe Connect)
3. App erhält `client_secret` und `connection_token`
4. App initialisiert Terminal SDK:
   ```typescript
   // Terminal SDK Initialisierung
   const terminal = await Terminal.create({
     connectionToken: response.data.payment_intent.connection_token
   });
   
   // Zahlung sammeln
   const result = await terminal.collectPaymentMethod(
     response.data.payment_intent.client_secret
   );
   
   // Zahlung bestätigen
   await terminal.confirmPayment(result.paymentIntent);
   ```
5. Webhook aktualisiert Status automatisch

**Unterstützt:**
- ✅ Tap-to-Pay (iPhone/Android)
- ✅ Kartenterminal (Stripe Terminal Hardware)
- ✅ Stripe Connect (Multi-Tenant)
- ✅ Platform Fee automatisch

**Status:** ✅ **Vollständig implementiert**

---

### 2. Online Payment (SPÄTER)

**Payment Method:** `"online"`

**Flow:**
1. App ruft `POST /api/v1/orders/with-payment-intent` mit `payment_method: "online"`
2. Backend erstellt Online Payment Intent (Stripe Connect)
3. App erhält `client_secret`
4. App verwendet Stripe Elements SDK:
   ```typescript
   // Stripe Elements SDK
   const stripe = Stripe(publishableKey);
   const elements = stripe.elements();
   const cardElement = elements.create('card');
   
   // Zahlung bestätigen
   const result = await stripe.confirmCardPayment(
     response.data.payment_intent.client_secret,
     { payment_method: { card: cardElement } }
   );
   ```
5. Webhook aktualisiert Status automatisch

**Unterstützt:**
- ✅ Stripe Elements (Embedded)
- ✅ Stripe Checkout (Redirect) - optional
- ✅ Stripe Connect (Multi-Tenant)
- ✅ Platform Fee automatisch

**Status:** ✅ **Implementiert** (Endpoint vorhanden, App-Integration später)

---

## 🏗️ Architektur-Details

### Stripe Connect Integration

**Alle Zahlungen laufen über Stripe Connect:**
- ✅ Funds gehen direkt an Tenant's Connected Account
- ✅ Platform Fee wird automatisch abgezogen
- ✅ Multi-Tenant Isolation
- ✅ Payout-Tracking

### Platform Fee Berechnung

**Automatisch berechnet:**
```typescript
const platformFeeCents = calculatePlatformFee(amount, tenant);
// Standard: 2% des Betrags
// Konfigurierbar pro Tenant
```

### Webhook-Verarbeitung

**Automatische Status-Updates:**
- `payment_intent.succeeded` → Payment Status = `succeeded`, Order Status = `paid`
- `payment_intent.failed` → Payment Status = `failed`
- `payment_intent.canceled` → Payment Status = `cancelled`

**Invoice-Automatisierung:**
- Order Status = `paid` → Invoice wird automatisch finalisiert
- Order Status = `cancelled` → Credit Note wird erstellt

---

## 📱 App-Integration Checkliste

### ✅ Bereit für App-Integration

1. ✅ **Order-Erstellung** - `POST /api/v1/orders/with-payment-intent`
2. ✅ **Kunde anlegen** - `POST /api/v1/customers`
3. ✅ **Terminal Payment** - Vollständig implementiert
4. ✅ **Online Payment** - Endpoint vorhanden (später)
5. ✅ **Payment Status** - `GET /api/v1/payments/:id`
6. ✅ **Stripe Connect** - Multi-Tenant Support
7. ✅ **Webhook-Verarbeitung** - Automatische Updates
8. ✅ **Tenant-Isolation** - Überall implementiert
9. ✅ **Input-Validierung** - Zod-Schemas vorhanden
10. ✅ **Error Handling** - Strukturierte Fehlerbehandlung

---

## 🎯 App-Entwickler Guide

### Schritt 1: Kunde anlegen (optional)

```typescript
// POST /api/v1/customers
const customer = await api.post('/api/v1/customers', {
  email: 'kunde@example.com',
  name: 'Max Mustermann',
  phone: '+49 123 456789'
});
```

### Schritt 2: Order + Payment Intent erstellen

```typescript
// POST /api/v1/orders/with-payment-intent
const response = await api.post('/api/v1/orders/with-payment-intent', {
  source: 'mobile_app',
  source_order_id: `app-${Date.now()}`,
  customer_id: customer.data.id, // Optional
  items: [
    {
      name: 'Produkt 1',
      quantity: 2,
      unit_price: 10.00,
      tax_rate: 19
    }
  ],
  currency: 'EUR',
  payment_method: 'terminal', // oder 'online'
  location_id: 'loc_xxx' // Optional für Terminal
});

const { order, payment, payment_intent } = response.data.data;
```

### Schritt 3: Zahlung sammeln

**Terminal:**
```typescript
// Terminal SDK
const terminal = await Terminal.create({
  connectionToken: payment_intent.connection_token
});

const result = await terminal.collectPaymentMethod(
  payment_intent.client_secret
);

await terminal.confirmPayment(result.paymentIntent);
```

**Online (später):**
```typescript
// Stripe Elements SDK
const stripe = Stripe(publishableKey);
const result = await stripe.confirmCardPayment(
  payment_intent.client_secret,
  { payment_method: { card: cardElement } }
);
```

### Schritt 4: Status prüfen (optional)

```typescript
// GET /api/v1/payments/:id
const paymentStatus = await api.get(`/api/v1/payments/${payment.id}`);
// Status wird auch automatisch via Webhook aktualisiert
```

---

## 🔐 Authentifizierung

### API Key (Empfohlen für App)

**Header:**
```
Authorization: Bearer <tenant-api-key>
```

**Tenant-Isolation:** Automatisch über API Key

### Clerk JWT (Alternative)

**Header:**
```
Authorization: Bearer <clerk-jwt-token>
X-Tenant-Id: <tenant-uuid> | <clerk-org-id>
```

**Tenant-Isolation:** Über `X-Tenant-Id` Header

---

## 📊 Datenfluss-Diagramm

```
┌──────────────┐
│  Mobile App  │
└──────┬───────┘
       │
       │ 1. POST /api/v1/orders/with-payment-intent
       ▼
┌─────────────────────────────────────┐
│     payments.mojo Backend            │
│                                      │
│  ┌──────────────────────────────┐  │
│  │ Order Service                 │  │
│  │ - Erstellt Order              │  │
│  │ - Berechnet Totals            │  │
│  │ - Erstellt Draft Invoice      │  │
│  └────────────┬──────────────────┘  │
│               │                      │
│  ┌────────────▼──────────────────┐  │
│  │ Payment Service                │  │
│  │ - Erstellt Payment Intent      │  │
│  │ - Speichert Payment in DB      │  │
│  └────────────┬──────────────────┘  │
│               │                      │
│  ┌────────────▼──────────────────┐  │
│  │ Stripe Connect Adapter         │  │
│  │ - Erstellt Payment Intent      │  │
│  │ - Platform Fee berechnen       │  │
│  │ - Destination Charge           │  │
│  └───────────────────────────────┘  │
└──────────────┬───────────────────────┘
               │
               │ Response: { order, payment, payment_intent }
               ▼
┌──────────────┐
│  Mobile App  │
│  - Terminal SDK / Stripe Elements
│  - Zahlung sammeln
└──────┬───────┘
       │
       │ Zahlung erfolgreich
       ▼
┌─────────────────────────────────────┐
│     Stripe                           │
│  - payment_intent.succeeded           │
└──────┬───────────────────────────────┘
       │
       │ Webhook
       ▼
┌─────────────────────────────────────┐
│     payments.mojo Backend            │
│  - Payment Status = succeeded        │
│  - Order Status = paid               │
│  - Invoice finalisiert               │
└───────────────────────────────────────┘
```

---

## ✅ Zusammenfassung

### Was funktioniert:

1. ✅ **Order-Erstellung** - Vollständig implementiert
2. ✅ **Payment Intent** - Terminal & Online
3. ✅ **Stripe Connect** - Multi-Tenant Support
4. ✅ **Webhook-Verarbeitung** - Automatische Updates
5. ✅ **Kombinierter Endpoint** - Order + Payment Intent in einem Schritt
6. ✅ **Kunde anlegen** - API vorhanden
7. ✅ **Tenant-Isolation** - Überall implementiert
8. ✅ **Input-Validierung** - Zod-Schemas

### Was die App braucht:

1. ✅ **API Key** - Tenant API Key für Authentifizierung
2. ✅ **Stripe Terminal SDK** - Für Terminal-Zahlungen
3. ✅ **Stripe Elements SDK** - Für Online-Zahlungen (später)

### Architektur-Status:

**✅ App-Ready** - Die Architektur ist vollständig vorbereitet für die App-Integration. Die App muss nur noch:
- Den neuen Endpoint `POST /api/v1/orders/with-payment-intent` aufrufen
- Terminal SDK oder Stripe Elements SDK integrieren
- Fertig! 🎉

---

**Erstellt von:** AI Code Review  
**Datum:** 2025-01-27

