# 💳 Payment Flow Evaluation - payments.mojo

**Datum:** 2025-01-27  
**Status:** ✅ **App-Ready nach Verbesserungen**

---

## 📊 Evaluation: Aktuelle Payment-Architektur

### ✅ Was bereits funktioniert

#### 1. Order-Erstellung
- **Endpoint:** `POST /api/v1/orders`
- **Status:** ✅ Funktioniert vollständig
- **Features:**
  - Kunden können angelegt werden (customer_id optional)
  - Produkte können hinzugefügt werden (items Array)
  - Automatische Invoice-Erstellung (Draft)
  - Idempotenz via `source` + `source_order_id`
  - Tenant-Isolation

#### 2. Terminal Payment Intent
- **Endpoint:** `POST /api/v1/terminal/payment-intent`
- **Status:** ✅ Funktioniert vollständig
- **Features:**
  - Erstellt Payment Intent mit Stripe Connect
  - Platform Fee Berechnung
  - Payment wird in DB gespeichert
  - Gibt `client_secret` und `connection_token` zurück
  - Unterstützt Tap-to-Pay und Kartenterminal

#### 3. Webhook-Verarbeitung
- **Endpoint:** `POST /api/v1/webhooks/stripe`
- **Status:** ✅ Funktioniert vollständig
- **Features:**
  - Aktualisiert Payment-Status automatisch
  - Aktualisiert Order-Status bei erfolgreicher Zahlung
  - Stripe Connect Fee-Tracking
  - Invoice-Automatisierung

---

## ⚠️ Problem: Zwei-Schritt-Prozess

### Vorher: 2 API-Calls nötig

```
App → POST /api/v1/orders
  ↓ Order erstellt (Order ID)
  ↓
App → POST /api/v1/terminal/payment-intent
  ↓ Payment Intent erstellt (client_secret)
  ↓
App → Terminal SDK
```

**Nachteile:**
- ❌ App muss 2 API-Calls machen
- ❌ Fehlerbehandlung komplexer
- ❌ Race Conditions möglich
- ❌ Nicht optimal für App-Integration

---

## ✅ Lösung: Kombinierter Endpoint

### Jetzt: 1 API-Call

```
App → POST /api/v1/orders/with-payment-intent
  ↓ Order erstellt
  ↓ Payment Intent erstellt
  ↓ Payment gespeichert
  ↓
  { order, payment, payment_intent }
  ↓
App → Terminal SDK
```

**Vorteile:**
- ✅ Atomare Operation
- ✅ Einfacher für App
- ✅ Keine Race Conditions
- ✅ Bessere Fehlerbehandlung

---

## 🎯 Implementierte Lösung

### Neuer Endpoint: `POST /api/v1/orders/with-payment-intent`

**Zweck:** Order + Payment Intent in einem Schritt erstellen

**Unterstützt:**
- ✅ **Terminal Payments** (POS/Tap-to-Pay)
- ✅ **Online Payments** (Stripe Elements - später)

**Features:**
- ✅ Stripe Connect Integration
- ✅ Platform Fee automatisch berechnet
- ✅ Payment wird in DB gespeichert
- ✅ Tenant-Isolation
- ✅ Input-Validierung (Zod)
- ✅ Error Handling

**Status:** ✅ **Implementiert**

---

## 🔄 Zahlungsflüsse

### Flow 1: Terminal/Tap-to-Pay (App) - JETZT

```
1. App: POST /api/v1/orders/with-payment-intent
   {
     "source": "mobile_app",
     "source_order_id": "app-123",
     "items": [
       { "name": "Produkt 1", "quantity": 2, "unit_price": 10.00, "tax_rate": 19 }
     ],
     "payment_method": "terminal",
     "location_id": "loc_xxx" // Optional
   }
   
2. Backend:
   ✅ Erstellt Order
   ✅ Erstellt Terminal Payment Intent (Stripe Connect)
   ✅ Berechnet Platform Fee
   ✅ Speichert Payment in DB
   ✅ Gibt alles zurück
   
3. App:
   ✅ Initialisiert Terminal SDK mit connection_token
   ✅ Sammelt Zahlung mit client_secret
   ✅ Terminal SDK gibt Erfolg/Fehler zurück
   
4. Webhook (automatisch):
   ✅ payment_intent.succeeded → Payment Status = succeeded
   ✅ Order Status = paid
   ✅ Invoice wird finalisiert
```

**Status:** ✅ **Vollständig implementiert**

---

### Flow 2: Online Payment (App) - SPÄTER

```
1. App: POST /api/v1/orders/with-payment-intent
   {
     "source": "mobile_app",
     "source_order_id": "app-123",
     "items": [...],
     "payment_method": "online",
     "customer_stripe_id": "cus_xxx" // Optional
   }
   
2. Backend:
   ✅ Erstellt Order
   ✅ Erstellt Online Payment Intent (Stripe Connect)
   ✅ Berechnet Platform Fee
   ✅ Speichert Payment in DB
   ✅ Gibt client_secret zurück
   
3. App:
   ✅ Verwendet Stripe Elements SDK
   ✅ Sammelt Zahlung mit client_secret
   ✅ SDK gibt Erfolg/Fehler zurück
   
4. Webhook (automatisch):
   ✅ payment_intent.succeeded → Payment Status = succeeded
   ✅ Order Status = paid
   ✅ Invoice wird finalisiert
```

**Status:** ✅ **Endpoint vorhanden, App-Integration später**

---

## 📱 App-Integration

### Was die App braucht:

1. ✅ **API Key** - Tenant API Key für Authentifizierung
2. ✅ **Stripe Terminal SDK** - Für Terminal-Zahlungen
3. ⏳ **Stripe Elements SDK** - Für Online-Zahlungen (später)

### App-Flow:

```typescript
// 1. Kunde anlegen (optional)
const customer = await api.post('/api/v1/customers', {
  email: 'kunde@example.com',
  name: 'Max Mustermann'
});

// 2. Order + Payment Intent erstellen
const response = await api.post('/api/v1/orders/with-payment-intent', {
  source: 'mobile_app',
  source_order_id: `app-${Date.now()}`,
  customer_id: customer.data.id,
  items: [
    { name: 'Produkt 1', quantity: 2, unit_price: 10.00, tax_rate: 19 }
  ],
  currency: 'EUR',
  payment_method: 'terminal', // oder 'online'
  location_id: 'loc_xxx' // Optional
});

const { order, payment, payment_intent } = response.data.data;

// 3. Zahlung sammeln (Terminal)
const terminal = await Terminal.create({
  connectionToken: payment_intent.connection_token
});

const result = await terminal.collectPaymentMethod(
  payment_intent.client_secret
);

await terminal.confirmPayment(result.paymentIntent);

// 4. Status prüfen (optional - wird auch via Webhook aktualisiert)
const paymentStatus = await api.get(`/api/v1/payments/${payment.id}`);
```

---

## 🏗️ Architektur-Übersicht

### Zahlungsfluss-Diagramm

```
┌─────────────────────────────────────────────────────────────┐
│                    Mobile App                                │
│  - Kunde anlegen (optional)                                  │
│  - Produkte zusammenstellen                                  │
│  - Bestellung aufgeben                                       │
└────────────────────┬────────────────────────────────────────┘
                     │
                     │ POST /api/v1/orders/with-payment-intent
                     │ (1 API-Call)
                     ▼
┌─────────────────────────────────────────────────────────────┐
│              payments.mojo Backend                            │
│                                                              │
│  ┌────────────────────────────────────────────────────┐    │
│  │ OrdersWithPaymentController                         │    │
│  │ 1. Validiert Input                                  │    │
│  │ 2. Prüft Tenant + Stripe Connect                   │    │
│  │ 3. Erstellt Order                                   │    │
│  │ 4. Erstellt Payment Intent (Terminal/Online)       │    │
│  │ 5. Speichert Payment                                │    │
│  │ 6. Gibt alles zurück                                │    │
│  └────────────────────┬───────────────────────────────┘    │
│                       │                                      │
│  ┌────────────────────▼───────────────────────────────┐    │
│  │ Order Service                                        │    │
│  │ - createOrder()                                      │    │
│  │ - Berechnet Totals                                   │    │
│  │ - Erstellt Draft Invoice                             │    │
│  └────────────────────┬───────────────────────────────┘    │
│                       │                                      │
│  ┌────────────────────▼───────────────────────────────┐    │
│  │ Payment Service                                      │    │
│  │ - createTerminalPaymentWithConnect()                │    │
│  │ - createPayment() (mit Stripe Connect)             │    │
│  └────────────────────┬───────────────────────────────┘    │
│                       │                                      │
│  ┌────────────────────▼───────────────────────────────┐    │
│  │ Stripe Adapters                                      │    │
│  │ - StripeTerminalAdapter                              │    │
│  │ - StripeConnectAdapter                               │    │
│  │ - Platform Fee Berechnung                           │    │
│  └─────────────────────────────────────────────────────┘    │
└────────────────────┬─────────────────────────────────────────┘
                     │
                     │ Response: { order, payment, payment_intent }
                     ▼
┌─────────────────────────────────────────────────────────────┐
│                    Mobile App                                │
│  Terminal SDK / Stripe Elements SDK                          │
│  - Zahlung sammeln                                           │
└────────────────────┬────────────────────────────────────────┘
                     │
                     │ Zahlung erfolgreich
                     ▼
┌─────────────────────────────────────────────────────────────┐
│              Stripe Webhook                                   │
│  payment_intent.succeeded                                     │
└────────────────────┬────────────────────────────────────────┘
                     │
                     │ POST /api/v1/webhooks/stripe
                     ▼
┌─────────────────────────────────────────────────────────────┐
│              payments.mojo Backend                            │
│  - Payment Status = succeeded                                │
│  - Order Status = paid                                       │
│  - Invoice finalisiert                                       │
└─────────────────────────────────────────────────────────────┘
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
9. ✅ **Platform Fee** - Automatisch berechnet
10. ✅ **Invoice-Automatisierung** - Bei erfolgreicher Zahlung

### Architektur-Status:

**✅ App-Ready** - Die Architektur ist vollständig vorbereitet für die App-Integration.

**Die App muss nur noch:**
- Den neuen Endpoint `POST /api/v1/orders/with-payment-intent` aufrufen
- Terminal SDK oder Stripe Elements SDK integrieren
- Fertig! 🎉

---

## 📝 Nächste Schritte für App-Entwicklung

1. ✅ **API Key** - Tenant API Key erstellen
2. ✅ **Endpoint testen** - `POST /api/v1/orders/with-payment-intent`
3. ✅ **Terminal SDK** - Integration in App
4. ⏳ **Online Payment** - Später mit Stripe Elements SDK

---

**Erstellt von:** AI Code Review  
**Datum:** 2025-01-27

