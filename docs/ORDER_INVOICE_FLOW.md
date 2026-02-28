# Order-Invoice Flow - payments.mojo

Dokumentation der automatischen Invoice-Erstellung und Status-Synchronisation bei Orders.

**Letzte Aktualisierung:** 2025-12-28

---

## Übersicht

Das payments.mojo System verwaltet automatisch Rechnungen basierend auf dem Order-Lifecycle. Diese Automatisierung reduziert manuelle Eingriffe und stellt Konsistenz zwischen Orders und Invoices sicher.

---

## Architektur

```
┌─────────────────────────────────────────────────────────────────────┐
│                         Order Lifecycle                              │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│   ┌─────────┐      ┌────────────┐      ┌───────────┐                │
│   │ pending │ ──── │ processing │ ──── │ completed │                │
│   └────┬────┘      └────────────┘      └─────┬─────┘                │
│        │                                      │                      │
│        │ Auto: Draft Invoice                  │ Auto: Finalize       │
│        ▼                                      ▼                      │
│   ┌─────────┐                           ┌─────────┐                  │
│   │  draft  │ ────────────────────────▶ │ issued  │                  │
│   └─────────┘                           └─────────┘                  │
│                                                                      │
│   Order: cancelled/refunded                                          │
│        │                                                             │
│        │ Auto: Credit Note                                           │
│        ▼                                                             │
│   ┌─────────────┐                                                    │
│   │ credit_note │                                                    │
│   └─────────────┘                                                    │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Automatische Aktionen

### 1. Order-Erstellung → Draft Invoice

**Trigger:** `POST /api/v1/orders`

Wenn eine neue Order erstellt wird, wird automatisch eine Draft-Invoice generiert.

```typescript
// OrderService.createOrder()
const order = await this.insertOrder(input);

// Automatisch Draft-Invoice erstellen
await invoiceService.createInvoiceFromOrder(order.id, 'system:auto');
```

**Draft Invoice enthält:**
- Alle Order-Items
- Preise, Steuern, Rabatte aus der Order
- Kundeninformationen
- Status: `draft`

---

### 2. Order Status → Invoice Finalisierung

**Trigger:** `PATCH /api/v1/orders/:id/status`

Bei bestimmten Status-Änderungen werden automatisch Invoice-Aktionen ausgelöst.

#### Status: `completed` oder `paid`

→ Draft Invoice wird finalisiert (Status: `issued`)

```typescript
// OrderService.handleInvoiceForStatusChange()
if (newStatus === 'completed' || newStatus === 'paid') {
  if (draftInvoice) {
    await invoiceService.finalizeInvoice(draftInvoice.id, changedBy);
  }
}
```

**Bei Finalisierung:**
- Rechnungsnummer wird generiert
- Status wird auf `issued` gesetzt
- PDF kann generiert werden
- Rechnung ist nicht mehr editierbar

---

#### Status: `cancelled` oder `refunded`

→ Credit Note wird erstellt (falls Invoice bereits issued)

```typescript
// OrderService.handleInvoiceForStatusChange()
if (newStatus === 'cancelled' || newStatus === 'refunded') {
  if (issuedInvoice && !existingCreditNote) {
    const creditNote = await invoiceService.createCreditNote(issuedInvoice.id, changedBy);
    await invoiceService.finalizeInvoice(creditNote.id, changedBy);
  }
}
```

**Credit Note:**
- Referenziert Original-Invoice
- Negativer Gesamtbetrag
- Wird automatisch finalisiert
- Type: `credit_note`

---

### 3. Idempotenz bei Order-Erstellung

Orders werden idempotent behandelt basierend auf `source` + `source_order_id`:

```typescript
// OrderService.createOrder()
const existing = await this.findBySource(input.source, input.source_order_id);

if (existing) {
  // Order existiert bereits
  if (input.status && input.status !== existing.status) {
    // Nur Status updaten wenn geändert
    await this.updateOrderStatus(existing.id, input.status, 'webhook:status_update');
  }
  return existing;
}
```

**Vorteile:**
- Webhook-Wiederholungen werden korrekt behandelt
- Keine doppelten Invoices
- Status-Updates werden durchgereicht

---

## Status-Matrix

### Order Status

| Status | Beschreibung | Invoice-Aktion |
|--------|--------------|----------------|
| `pending` | Neue Order | Draft Invoice erstellen |
| `processing` | In Bearbeitung | Keine |
| `completed` | Abgeschlossen | Invoice finalisieren |
| `paid` | Bezahlt | Invoice finalisieren |
| `cancelled` | Storniert | Credit Note erstellen |
| `refunded` | Erstattet | Credit Note erstellen |

### Invoice Status

| Status | Beschreibung | Editierbar |
|--------|--------------|------------|
| `draft` | Entwurf | ✅ Ja |
| `issued` | Ausgestellt | ❌ Nein |
| `paid` | Bezahlt | ❌ Nein |
| `cancelled` | Storniert | ❌ Nein |

### Invoice Type

| Type | Beschreibung |
|------|--------------|
| `invoice` | Standard-Rechnung |
| `credit_note` | Gutschrift/Storno |

---

## API-Beispiele

### 1. Order erstellen (mit automatischer Draft Invoice)

```bash
curl -X POST http://localhost:3000/api/v1/orders \
  -H "Authorization: Bearer $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "source": "woocommerce",
    "source_order_id": "WC-12345",
    "customer_id": "cust-001",
    "items": [
      {
        "name": "Premium Kurs",
        "quantity": 1,
        "unit_price": 9900,
        "tax_rate": 19
      }
    ],
    "currency": "EUR"
  }'
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "order-uuid",
    "status": "pending",
    "grand_total": 11781,
    ...
  }
}
```

**Automatisch erstellt:** Draft Invoice mit Status `draft`

---

### 2. Order abschließen (finalisiert Invoice)

```bash
curl -X PATCH http://localhost:3000/api/v1/orders/order-uuid/status \
  -H "Authorization: Bearer $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"status": "completed"}'
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "order-uuid",
    "status": "completed",
    ...
  }
}
```

**Automatisch:** Invoice Status → `issued`, Rechnungsnummer generiert

---

### 3. Order stornieren (erstellt Credit Note)

```bash
curl -X PATCH http://localhost:3000/api/v1/orders/order-uuid/status \
  -H "Authorization: Bearer $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"status": "cancelled"}'
```

**Automatisch:** Credit Note erstellt und finalisiert

---

## Webhook-Integration

### WooCommerce / Externe Systeme

Externe Systeme können Order-Updates via Webhook senden:

```bash
# Webhook: Order bezahlt
curl -X POST http://localhost:3000/api/v1/orders \
  -H "Authorization: Bearer $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "source": "woocommerce",
    "source_order_id": "WC-12345",
    "status": "paid",
    ...
  }'
```

**Idempotenz:**
1. Order existiert → Status-Update auslösen
2. Order existiert nicht → Neu erstellen mit Status

---

## Fehlerbehandlung

### Invoice-Erstellung fehlgeschlagen

```typescript
try {
  await invoiceService.createInvoiceFromOrder(orderId, 'system:auto');
} catch (error) {
  logger.error('Failed to auto-create draft invoice', { orderId, error });
  // Order wird trotzdem erstellt, Invoice kann manuell nachgeholt werden
}
```

**Verhalten:** Order wird erstellt, Fehler wird geloggt, keine Exception

### Invoice-Finalisierung fehlgeschlagen

```typescript
try {
  await invoiceService.finalizeInvoice(invoiceId, changedBy);
} catch (error) {
  logger.error('Error handling invoice for status change', { orderId, error });
  // Order-Status wird trotzdem aktualisiert
}
```

**Verhalten:** Order-Status wird aktualisiert, Invoice-Fehler wird geloggt

---

## Logging

Alle automatischen Aktionen werden detailliert geloggt:

```
INFO Order created { orderId, source, sourceOrderId, tenantId, status, grandTotal }
INFO Draft invoice automatically created for order { orderId }
INFO Order status updated { orderId, oldStatus, newStatus, changedBy }
INFO Invoice automatically finalized for completed order { orderId, invoiceId }
INFO Credit note automatically created for cancelled order { orderId, originalInvoiceId, creditNoteId }
```

---

## Konfiguration

### Order Status Validierung

Gültige Status-Werte:

```typescript
const validStatuses = ['pending', 'processing', 'completed', 'paid', 'cancelled', 'refunded'];
```

### Automatische Aktionen deaktivieren

Aktuell nicht konfigurierbar. Automatisierung ist immer aktiv.

**Workaround:** Manuell Invoice-Endpunkte verwenden wenn mehr Kontrolle benötigt.

---

## Best Practices

### 1. Idempotenz nutzen

Verwende immer `source` + `source_order_id`:

```json
{
  "source": "pos",
  "source_order_id": "POS-2025-00001"
}
```

### 2. Status-Flow beachten

```
pending → processing → completed/paid → (cancelled/refunded)
```

### 3. Webhook-Retry

Bei Fehlern den gleichen Request wiederholen - Idempotenz sorgt für korrektes Verhalten.

### 4. Invoice vor Order-Stornierung prüfen

Vor `cancelled` Status prüfen ob bereits Rechnung erstellt:
- Keine Invoice → Order wird storniert, keine Credit Note
- Draft Invoice → Draft wird gelöscht/storniert
- Issued Invoice → Credit Note wird erstellt

---

## Diagramm: Vollständiger Flow

```mermaid
sequenceDiagram
    participant Client
    participant OrderAPI
    participant OrderService
    participant InvoiceService
    participant DB

    Client->>OrderAPI: POST /orders
    OrderAPI->>OrderService: createOrder()
    OrderService->>DB: Check existing (source+sourceOrderId)
    
    alt Order exists
        OrderService->>OrderService: updateOrderStatus()
    else New order
        OrderService->>DB: Insert order
        OrderService->>InvoiceService: createInvoiceFromOrder()
        InvoiceService->>DB: Insert draft invoice
    end
    
    OrderService-->>Client: Order created

    Note over Client,DB: Later: Order completed

    Client->>OrderAPI: PATCH /orders/:id/status
    OrderAPI->>OrderService: updateOrderStatus(completed)
    OrderService->>DB: Update order status
    OrderService->>InvoiceService: finalizeInvoice()
    InvoiceService->>DB: Update invoice status → issued
    OrderService-->>Client: Order updated
```

---

## Siehe auch

- [Products API](PRODUCTS_API.md) - Produkte und Preise
- [Entitlements API](ENTITLEMENTS_API.md) - Berechtigungen nach Kauf
- [STATUS.md](STATUS.md) - Implementierungsstatus




