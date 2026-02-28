# 📱 App Payment Flow - Analyse & Architektur

**Datum:** 2025-01-27  
**Status:** 🔄 **Architektur-Evaluation & Verbesserungen**

---

## 🎯 Anforderungen

### Hauptanforderung: Handy-App Integration

**Flow:**
1. App erstellt Order (Kunden anlegen, Produkte zusammenstellen)
2. App erstellt Payment Intent (Stripe)
3. Zahlung wird abgewickelt (Terminal/Tap-to-Pay oder Online)
4. Webhook aktualisiert Payment-Status

**Zahlungsarten:**
- **Terminal/Tap-to-Pay:** App mit Kartenterminal oder Tap-to-Pay
- **Online:** App mit Stripe Elements/Checkout (später)

**Alle Zahlungen:** Über Stripe Connect (Multi-Tenant)

---

## 📊 Aktuelle Architektur-Analyse

### ✅ Was bereits funktioniert

#### 1. Order-Erstellung
- **Endpoint:** `POST /api/v1/orders`
- **Status:** ✅ Funktioniert
- **Features:**
  - Kunden können angelegt werden (customer_id optional)
  - Produkte können hinzugefügt werden (items Array)
  - Automatische Invoice-Erstellung (Draft)
  - Idempotenz via `source` + `source_order_id`
  - Tenant-Isolation

#### 2. Terminal Payment Intent
- **Endpoint:** `POST /api/v1/terminal/payment-intent`
- **Status:** ✅ Funktioniert
- **Features:**
  - Erstellt Payment Intent mit Stripe Connect
  - Platform Fee Berechnung
  - Payment wird in DB gespeichert
  - Gibt `client_secret` und `connection_token` zurück
  - Unterstützt Tap-to-Pay und Kartenterminal

#### 3. Webhook-Verarbeitung
- **Endpoint:** `POST /api/v1/webhooks/stripe`
- **Status:** ✅ Funktioniert
- **Features:**
  - Aktualisiert Payment-Status automatisch
  - Aktualisiert Order-Status bei erfolgreicher Zahlung
  - Stripe Connect Fee-Tracking

---

## ⚠️ Problem: Zwei-Schritt-Prozess

### Aktueller Flow (2 API-Calls)

```
App → POST /api/v1/orders
  ↓
  Order erstellt (Order ID zurück)
  ↓
App → POST /api/v1/terminal/payment-intent
  ↓
  Payment Intent erstellt (client_secret zurück)
  ↓
App → Terminal SDK (Zahlung)
```

**Problem:**
- App muss 2 API-Calls machen
- Fehlerbehandlung komplexer
- Race Conditions möglich (Order erstellt, aber Payment Intent fehlgeschlagen)

---

## ✅ Lösung: Kombinierter Endpoint

### Neuer Flow (1 API-Call)

```
App → POST /api/v1/orders/with-payment-intent
  ↓
  Order erstellt
  Payment Intent erstellt
  Payment in DB gespeichert
  ↓
  { order, payment_intent, client_secret, connection_token }
  ↓
App → Terminal SDK (Zahlung)
```

**Vorteile:**
- ✅ Atomare Operation (Order + Payment Intent in einem Schritt)
- ✅ Einfacher für App-Integration
- ✅ Keine Race Conditions
- ✅ Bessere Fehlerbehandlung

---

## 🏗️ Architektur-Plan

### 1. Neuer Endpoint: `POST /api/v1/orders/with-payment-intent`

**Zweck:** Order + Payment Intent in einem Schritt erstellen

**Request Body:**
```json
{
  // Order-Daten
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
  
  // Payment-Daten
  "payment_method": "terminal", // "terminal" | "online" (später)
  "location_id": "optional-for-terminal",
  "reader_id": "optional-for-terminal"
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
      ...
    },
    "payment": {
      "id": "payment-uuid",
      "status": "pending",
      "amount": 23.80,
      ...
    },
    "payment_intent": {
      "payment_intent_id": "pi_xxx",
      "client_secret": "pi_xxx_secret_xxx",
      "connection_token": "tok_xxx", // Nur für Terminal
      "expires_at": 1234567890
    }
  }
}
```

### 2. Online Payment Intent (später)

**Endpoint:** `POST /api/v1/payments/create-intent`

**Zweck:** Payment Intent für Online-Zahlungen (Stripe Elements/Checkout)

**Request Body:**
```json
{
  "order_id": "order-uuid",
  "customer_id": "stripe-customer-id-optional",
  "return_url": "https://app.example.com/success",
  "cancel_url": "https://app.example.com/cancel"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "payment_intent_id": "pi_xxx",
    "client_secret": "pi_xxx_secret_xxx",
    "checkout_url": "https://checkout.stripe.com/..." // Optional für Redirect
  }
}
```

---

## 🔄 Zahlungsflüsse

### Flow 1: Terminal/Tap-to-Pay (App)

```
1. App: POST /api/v1/orders/with-payment-intent
   {
     "source": "mobile_app",
     "source_order_id": "app-123",
     "items": [...],
     "payment_method": "terminal",
     "location_id": "loc_xxx" // Optional
   }
   
2. Backend:
   - Erstellt Order
   - Erstellt Terminal Payment Intent (Stripe Connect)
   - Speichert Payment in DB
   - Gibt client_secret + connection_token zurück
   
3. App:
   - Initialisiert Terminal SDK mit connection_token
   - Sammelt Zahlung mit client_secret
   - Terminal SDK gibt Erfolg/Fehler zurück
   
4. Webhook (automatisch):
   - payment_intent.succeeded → Payment Status = succeeded
   - Order Status = paid
   - Invoice wird finalisiert
```

### Flow 2: Online Payment (später)

```
1. App: POST /api/v1/orders/with-payment-intent
   {
     "source": "mobile_app",
     "source_order_id": "app-123",
     "items": [...],
     "payment_method": "online"
   }
   
2. Backend:
   - Erstellt Order
   - Erstellt Online Payment Intent (Stripe Connect)
   - Speichert Payment in DB
   - Gibt client_secret zurück
   
3. App:
   - Verwendet Stripe Elements SDK
   - Sammelt Zahlung mit client_secret
   - SDK gibt Erfolg/Fehler zurück
   
4. Webhook (automatisch):
   - payment_intent.succeeded → Payment Status = succeeded
   - Order Status = paid
   - Invoice wird finalisiert
```

---

## 📋 Implementierungs-Plan

### Phase 1: Terminal Payment (JETZT)

1. ✅ **Neuer Endpoint:** `POST /api/v1/orders/with-payment-intent`
   - Erstellt Order
   - Erstellt Terminal Payment Intent
   - Speichert Payment
   - Gibt alles zurück

2. ✅ **Validierung:**
   - Order-Schema Validierung
   - Payment-Method Validierung
   - Tenant-Isolation

3. ✅ **Error Handling:**
   - Rollback bei Fehlern
   - Transaktionale Operationen

### Phase 2: Online Payment (SPÄTER)

1. ⏳ **Online Payment Intent Endpoint**
2. ⏳ **Stripe Elements Integration**
3. ⏳ **Checkout Session Support**

---

## 🔍 Aktuelle Lücken

### ❌ Fehlt noch:

1. **Kombinierter Endpoint** - Order + Payment Intent in einem Schritt
2. **Online Payment Intent** - Für Stripe Elements/Checkout (später)
3. **Customer-Erstellung** - App muss Kunden anlegen können

### ✅ Bereits vorhanden:

1. ✅ Order-Erstellung funktioniert
2. ✅ Terminal Payment Intent funktioniert
3. ✅ Webhook-Verarbeitung funktioniert
4. ✅ Stripe Connect Integration funktioniert
5. ✅ Platform Fee Berechnung funktioniert

---

## 🎯 Nächste Schritte

1. **Implementiere:** `POST /api/v1/orders/with-payment-intent`
2. **Teste:** Terminal Payment Flow
3. **Dokumentiere:** API für App-Entwicklung
4. **Später:** Online Payment Intent Endpoint

---

**Erstellt von:** AI Code Review  
**Datum:** 2025-01-27

