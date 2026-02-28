# Edge Cases Analyse - payments.mojo

**Datum:** 2024-12-19  
**Status:** 🟢 Großteils behoben - Kritische und wichtige Edge Cases behoben  
**Letzte Aktualisierung:** 2024-12-19 - Multi-Tenancy-Isolation, Race Conditions, JSON-Parsing und Optimistic Locking implementiert

## Executive Summary

Diese Analyse identifiziert kritische Edge Cases in der payments.mojo Software, die zu Sicherheitslücken, Dateninkonsistenzen oder Systemausfällen führen können. Die meisten Probleme betreffen:

1. **Multi-Tenancy-Isolation** - Fehlende Tenant-Prüfungen ermöglichen potenzielle Datenlecks
2. **Race Conditions** - Gleichzeitige Requests können zu inkonsistenten Zuständen führen
3. **Null/Undefined-Handling** - Unbehandelte Null-Werte führen zu Runtime-Fehlern
4. **Transaktionsfehler** - Fehlende oder unvollständige Transaktionen
5. **Webhook-Idempotenz** - Potenzielle Duplikate bei Webhook-Verarbeitung

---

## 🔴 KRITISCH: Multi-Tenancy-Isolation

### Problem 1: Fehlende Tenant-Prüfung in `getOrderById` ✅ BEHOBEN

**Datei:** `src/domains/order/services/order.service.ts:262`

**Status:** ✅ **BEHOBEN** - Tenant-Parameter wurde hinzugefügt

**Implementierung:**
```typescript
async getOrderById(id: string, tenantId?: string): Promise<Order | null> {
  const query = db('orders').where('id', id);
  if (tenantId) {
    query.where('tenant_id', tenantId);
  }
  const order = await query.first();
  if (!order) return null;

  return {
    ...order,
    metadata: typeof order.metadata === 'string' ? JSON.parse(order.metadata) : order.metadata,
  };
}
```

### Problem 2: Fehlende Tenant-Prüfung in `getOrderByIdWithItems` ✅ BEHOBEN

**Datei:** `src/domains/order/services/order.service.ts:267`

**Status:** ✅ **BEHOBEN** - Tenant-Parameter wurde hinzugefügt

**Implementierung:**
```typescript
async getOrderByIdWithItems(id: string, tenantId?: string): Promise<OrderWithItems | null> {
  const orderQuery = db('orders').where('id', id);
  if (tenantId) {
    orderQuery.where('tenant_id', tenantId);
  }
  const [order, items] = await Promise.all([
    orderQuery.first(),
    db('order_items').where('order_id', id),
  ]);
  // ...
}
```

### Problem 3: Controller ruft Service ohne Tenant-Prüfung auf ✅ BEHOBEN

**Datei:** `src/api/v1/orders/orders.controller.ts:71`

**Status:** ✅ **BEHOBEN** - Tenant-Prüfungen wurden in allen Controller-Methoden hinzugefügt

**Implementierung:**
- `getOrderById`: Extrahiert tenantId und übergibt an Service, zusätzliche Sicherheitsprüfung
- `updateOrderStatus`: Extrahiert tenantId und übergibt an Service, zusätzliche Sicherheitsprüfung
- `getOrderBySource`: Extrahiert tenantId und übergibt an Service, zusätzliche Sicherheitsprüfung
- `createOrder`: Validiert, dass tenantId vorhanden ist für API-Key-Authentifizierung

### Problem 4: Payment Service ohne Tenant-Isolation ✅ BEHOBEN

**Datei:** `src/domains/payment/services/payment.service.ts:105-108`

**Status:** ✅ **BEHOBEN** - Tenant-Parameter wurde zu allen Payment-Service-Methoden hinzugefügt

**Implementierung:**
- `getPaymentById`: Tenant-Parameter hinzugefügt
- `getPaymentsByOrderId`: Tenant-Parameter hinzugefügt
- `getPaymentSummaryForOrder`: Tenant-Parameter hinzugefügt
- `createTerminalPayment`: tenant_id wird jetzt als `null` statt leerer String gesetzt

**Zusätzlich behoben:**
- Terminal-Controller: Alle Payment-Abfragen verwenden jetzt Tenant-Isolation
- Webhook-Handler: Verwenden Tenant-IDs aus Orders für Isolation

---

## 🟡 MITTEL: Race Conditions

### Problem 5: Race Condition bei Order-Erstellung ✅ BEHOBEN

**Datei:** `src/domains/order/services/order.service.ts:17`

**Status:** ✅ **BEHOBEN** - Unique Constraint mit tenant_id wurde hinzugefügt

**Implementierung:**
- Migration `054_fix_orders_unique_constraint_with_tenant.ts` erstellt
- Partial Unique Index für Orders mit tenant_id: `(source, source_order_id, tenant_id)`
- Separate Partial Unique Index für Orders ohne tenant_id: `(source, source_order_id)`
- Verhindert Race Conditions bei gleichzeitigen Order-Erstellungen

### Problem 6: Race Condition bei Payment-Update ✅ BEHOBEN

**Datei:** `src/domains/payment/services/payment.service.ts:95`

**Status:** ✅ **BEHOBEN** - Optimistic Locking wurde implementiert

**Implementierung:**
- `updatePayment` akzeptiert jetzt optionalen `expectedUpdatedAt` Parameter
- Prüft `updated_at` vor Update (Optimistic Locking)
- WHERE-Clause enthält `updated_at` Check für atomare Updates
- Gibt `null` zurück bei Konflikten (Caller kann retry)

### Problem 7: Race Condition bei Webhook-Idempotenz

**Datei:** `src/api/v1/webhooks/stripe.webhook.ts:146-158`

```typescript
const insertResult = await db.raw(
  `INSERT INTO webhook_events (event_id, provider, event_type, event_data, processed_at)
   VALUES (?, ?, ?, ?::jsonb, ?)
   ON CONFLICT (event_id) DO NOTHING
   RETURNING id`,
  [eventId, 'stripe', eventType, JSON.stringify(event), new Date()]
);
```

**Edge Case:** Zwei identische Webhooks können gleichzeitig ankommen. Die Idempotenz-Prüfung ist korrekt implementiert, ABER: Was passiert, wenn die Verarbeitung zwischen INSERT und Processing fehlschlägt?

**Risiko:** 🟡 MITTEL - Webhook wird als verarbeitet markiert, aber nicht verarbeitet

**Lösung:** Status-Feld in `webhook_events` hinzufügen (`pending`, `processing`, `completed`, `failed`).

---

## 🟡 MITTEL: Null/Undefined-Handling

### Problem 8: Undefined tenantId in Order-Erstellung

**Datei:** `src/api/v1/orders/orders.controller.ts:98`

```typescript
const tenantId = apiKeyInfo?.tenant_id;
// ...
const order = await orderService.createOrder(input, tenantId);
```

**Edge Case:** `tenantId` kann `undefined` sein. Der Service erstellt dann Orders ohne `tenant_id`, was zu Dateninkonsistenz führt.

**Risiko:** 🟡 MITTEL - Orders ohne Tenant-Zuordnung

**Lösung:** Prüfung hinzufügen:
```typescript
if (!tenantId) {
  res.status(400).json({
    success: false,
    error: { message: 'Tenant ID is required', code: 'MISSING_TENANT_ID' },
  });
  return;
}
```

### Problem 9: Leerer String statt null für tenant_id

**Datei:** `src/domains/payment/services/payment.service.ts:159`

```typescript
tenant_id: '', // Will be set from order
```

**Edge Case:** Leerer String wird verwendet statt `null`. Dies kann zu Problemen bei Datenbankabfragen führen (`WHERE tenant_id = ''` vs `WHERE tenant_id IS NULL`).

**Risiko:** 🟡 MITTEL - Inkonsistente Datenbankabfragen

**Lösung:** `null` verwenden oder explizit aus Order laden.

### Problem 10: Undefined req.body in Validation Middleware

**Datei:** `src/api/middleware/validation.middleware.ts:15`

```typescript
req.body = schema.parse(req.body);
```

**Edge Case:** Was passiert, wenn `req.body` `undefined` ist? Zod könnte einen Fehler werfen, aber die Fehlerbehandlung ist unklar.

**Risiko:** 🟡 MITTEL - Unerwartete Fehler bei leeren Requests

**Lösung:** Default-Wert hinzufügen:
```typescript
req.body = schema.parse(req.body || {});
```

---

## 🟡 MITTEL: Transaktionsfehler

### Problem 11: Invoice-Erstellung außerhalb der Transaktion

**Datei:** `src/domains/order/services/order.service.ts:128-137`

```typescript
// Order wird in Transaktion erstellt
const { order, orderItems } = await withTransaction(...);

// Invoice wird AUSSERHALB der Transaktion erstellt
if (!input.skip_invoice) {
  try {
    await invoiceService.createInvoiceFromOrder(orderId, 'system:auto');
  } catch (error: any) {
    logger.error('Failed to auto-create draft invoice', ...);
  }
}
```

**Edge Case:** Order existiert, aber Invoice-Erstellung schlägt fehl. Order ist ohne Invoice, was zu inkonsistentem Zustand führt.

**Risiko:** 🟡 MITTEL - Inkonsistente Daten (Order ohne Invoice)

**Lösung:** 
- Retry-Mechanismus implementieren
- Oder: Invoice-Erstellung in separaten Job verschieben
- Oder: Status-Feld `invoice_creation_pending` hinzufügen

### Problem 12: Fehlende Transaktion bei Payment-Update

**Datei:** `src/domains/payment/services/payment.service.ts:95`

```typescript
await db('payments').where('id', paymentId).update(updateData);
```

**Edge Case:** Wenn mehrere Felder gleichzeitig aktualisiert werden müssen (z.B. Status + Ledger), kann ein Teil-Updates fehlschlagen.

**Risiko:** 🟡 MITTEL - Inkonsistente Payment-Daten

---

## 🟡 MITTEL: JSON-Parsing-Fehler

### Problem 13: Zirkuläre Referenzen in parseMetadata ✅ BEHOBEN

**Datei:** `src/utils/database-helpers.ts:12-21`

**Status:** ✅ **BEHOBEN** - parseMetadata wurde erweitert

**Implementierung:**
- Prüft auf zirkuläre Referenzen durch `JSON.stringify` Test
- Behandelt null/undefined, leere Strings, Arrays und andere Typen sicher
- Gibt immer ein Objekt zurück (nie null/undefined)
- Alle Service-Methoden verwenden jetzt `parseMetadata` statt direkter `JSON.parse` Aufrufe

### Problem 14: JSON.parse ohne vollständige Fehlerbehandlung ✅ BEHOBEN

**Datei:** `src/domains/order/services/order.service.ts:159`

**Status:** ✅ **BEHOBEN** - Alle JSON.parse Aufrufe wurden durch `parseMetadata` ersetzt

**Implementierung:**
- Order-Service: Alle `JSON.parse` Aufrufe durch `parseMetadata` ersetzt
- Invoice-Service: `JSON.parse` Aufrufe durch `parseMetadata` ersetzt
- Payment-Service: `JSON.parse` Aufrufe durch `parseMetadata` ersetzt
- Konsistente Fehlerbehandlung überall

---

## 🟡 MITTEL: Zahlungs-Edge-Cases

### Problem 15: Rundungsfehler bei Cent-Konvertierung

**Datei:** `src/domains/payment/services/payment.service.ts:189-190`

```typescript
const platformFeeEur = input.application_fee_amount / 100; // Convert cents to EUR
const netAmountToTenant = input.amount - platformFeeEur;
```

**Edge Case:** Division durch 100 kann zu Rundungsfehlern führen (z.B. 1.999999999 statt 2.00).

**Risiko:** 🟡 MITTEL - Ungenauigkeiten bei Geldbeträgen

**Lösung:** Decimal-Bibliothek verwenden oder auf Cent-Basis arbeiten.

### Problem 16: Undefined platform_fee_amount

**Datei:** `src/domains/payment/services/payment.service.ts:251-254`

```typescript
if (processorFee !== undefined && payment.platform_fee_amount) {
  updateData.processor_fee_amount = processorFee;
  updateData.net_amount_to_tenant =
    payment.amount - payment.platform_fee_amount - processorFee;
}
```

**Edge Case:** Was passiert, wenn `payment.platform_fee_amount` `null` oder `0` ist? Die Bedingung ist `truthy`, aber `0` ist falsy.

**Risiko:** 🟡 MITTEL - Falsche Berechnung wenn platform_fee_amount = 0

**Lösung:** Explizite Prüfung:
```typescript
if (processorFee !== undefined && payment.platform_fee_amount !== null && payment.platform_fee_amount !== undefined) {
```

### Problem 17: Division durch Null bei Refund-Berechnung

**Datei:** `src/api/v1/webhooks/stripe.webhook.ts:712`

```typescript
const refundRatio = refundAmount / originalAmount;
```

**Edge Case:** Was passiert, wenn `originalAmount` 0 ist? Division durch Null führt zu `Infinity`.

**Risiko:** 🟡 MITTEL - Runtime-Fehler bei Refunds von 0-Euro-Payments

**Lösung:** Prüfung hinzufügen:
```typescript
if (originalAmount === 0) {
  logger.warn('Cannot calculate refund ratio for zero-amount payment', { paymentId });
  return;
}
const refundRatio = refundAmount / originalAmount;
```

---

## 🟢 NIEDRIG: Validierungs-Edge-Cases

### Problem 18: Fehlende Validierung von tenantId Format

**Datei:** `src/api/middleware/auth.middleware.ts:88`

```typescript
if (apiKeyTenantId && isValidUUID(apiKeyTenantId)) {
  const tenant = await tenantRepository.findById(apiKeyTenantId);
  // ...
}
```

**Edge Case:** UUID-Validierung ist vorhanden, aber was passiert, wenn `apiKeyTenantId` ein SQL-Injection-Versuch ist?

**Risiko:** 🟢 NIEDRIG - Knex sollte SQL-Injection verhindern, aber Validierung ist gut

**Lösung:** Bereits implementiert (isValidUUID), aber könnte zusätzlich sanitized werden.

### Problem 19: Unbegrenzte Array-Größen in Validation

**Datei:** `src/utils/validation.ts:77`

```typescript
items: Joi.array().items(orderItemSchema).min(1).max(1000).required()
```

**Edge Case:** 1000 Items ist ein hohes Limit. Was passiert bei sehr großen Orders? Performance-Probleme.

**Risiko:** 🟢 NIEDRIG - Performance bei sehr großen Orders

**Lösung:** Limit könnte niedriger sein (z.B. 100) oder Pagination für Items implementieren.

---

## 🟡 MITTEL: Webhook-Edge-Cases

### Problem 20: Webhook-Verarbeitung ohne Order

**Datei:** `src/api/v1/webhooks/stripe.webhook.ts:296-299`

```typescript
if (!orderId) {
  logger.warn('Payment Intent has no order_id in metadata', { providerReference });
  return;
}
```

**Edge Case:** Webhook wird stillschweigend ignoriert. Payment existiert in Stripe, aber nicht in unserer DB. Keine Fehlerbehandlung.

**Risiko:** 🟡 MITTEL - Verlorene Payments

**Lösung:** 
- Payment in DB erstellen, wenn nicht vorhanden
- Oder: Alert/Notification senden
- Oder: Retry-Mechanismus für fehlgeschlagene Webhooks

### Problem 21: Doppelte Payment-Status-Updates

**Datei:** `src/api/v1/webhooks/stripe.webhook.ts:312-318`

```typescript
await paymentService.updatePaymentStatus(
  payment.id,
  PaymentStatus.SUCCEEDED,
  'webhook:stripe',
  ...
);
// ...
await paymentService.updatePayment(payment.id, updateData);
```

**Edge Case:** Zwei separate Updates könnten zu Race Conditions führen, wenn Webhooks gleichzeitig ankommen.

**Risiko:** 🟡 MITTEL - Inkonsistente Payment-Status

**Lösung:** Beide Updates in einer Transaktion oder einem Update kombinieren.

### Problem 22: Fehlende Validierung von Stripe-Event-Daten

**Datei:** `src/api/v1/webhooks/stripe.webhook.ts:114`

```typescript
const event = req.body;
eventType = event.type || 'unknown';
```

**Edge Case:** Was passiert, wenn `req.body` nicht die erwartete Struktur hat? `event.data.object` könnte undefined sein.

**Risiko:** 🟡 MITTEL - Runtime-Fehler bei ungültigen Webhook-Daten

**Lösung:** Validierung hinzufügen:
```typescript
if (!event || !event.type || !event.data || !event.data.object) {
  logger.error('Invalid webhook event structure', { event });
  res.status(400).json({ success: false, error: { code: 'INVALID_EVENT' } });
  return;
}
```

---

## 🟡 MITTEL: Authentifizierungs-Edge-Cases

### Problem 23: Tenant-Resolution-Fehler werden ignoriert

**Datei:** `src/api/middleware/auth.middleware.ts:215-224`

```typescript
} catch (tenantError: any) {
  // Log but don't fail authentication if tenant resolution fails
  logger.warn('Error resolving tenant for Clerk user', {
    error: tenantError.message,
    ...
  });
  // Continue without tenant - some endpoints work without tenant context
}
```

**Edge Case:** Authentifizierung wird fortgesetzt, auch wenn Tenant-Resolution fehlschlägt. Endpoints, die Tenant benötigen, könnten fehlschlagen.

**Risiko:** 🟡 MITTEL - Unerwartete Fehler in Endpoints, die Tenant benötigen

**Lösung:** Endpoints sollten explizit prüfen, ob Tenant vorhanden ist, oder Middleware sollte fehlschlagen.

### Problem 24: Fallback auf JSON.stringify bei Webhook-Signatur

**Datei:** `src/api/v1/webhooks/stripe.webhook.ts:64-72`

```typescript
if (!rawBody) {
  // Fallback: try to use parsed body (not ideal, but better than nothing)
  try {
    const stripe = stripeClient();
    stripe.webhooks.constructEvent(JSON.stringify(req.body), signature, webhookSecret);
    return true;
  } catch (error: any) {
    logger.error('Stripe webhook signature verification failed', { error: error.message });
    return false;
  }
}
```

**Edge Case:** Fallback auf `JSON.stringify(req.body)` ist unsicher, da die Signatur auf dem originalen Body basiert, nicht auf dem re-stringified Body.

**Risiko:** 🟡 MITTEL - Sicherheitslücke bei Webhook-Signatur-Verifizierung

**Lösung:** Raw Body sollte immer verfügbar sein. Middleware sollte sicherstellen, dass `rawBody` gesetzt ist.

---

## 🟢 NIEDRIG: Performance-Edge-Cases

### Problem 25: N+1 Problem bei Payment-Ledger-Abfragen

**Datei:** `src/api/v1/webhooks/stripe.webhook.ts:358-373`

```typescript
const ledgerEntries = await ledgerService.getPaymentLedger(payment.id);
for (const entry of ledgerEntries) {
  if (entry.status === LedgerEntryStatus.PENDING) {
    await ledgerService.updateEntryStatus(...);
  }
}
```

**Edge Case:** Loop mit async Operations kann zu Performance-Problemen führen, wenn viele Entries vorhanden sind.

**Risiko:** 🟢 NIEDRIG - Performance bei vielen Ledger-Entries

**Lösung:** Batch-Update verwenden:
```typescript
await ledgerService.updateEntryStatusBatch(
  ledgerEntries.filter(e => e.status === LedgerEntryStatus.PENDING).map(e => e.id),
  LedgerEntryStatus.COMPLETED
);
```

---

## Zusammenfassung nach Priorität

### 🔴 KRITISCH (Sofort beheben)
1. Multi-Tenancy-Isolation in `getOrderById` und `getOrderByIdWithItems`
2. Multi-Tenancy-Isolation in Payment-Service
3. Tenant-Prüfung in Controllern

### 🟡 MITTEL (Bald beheben)
4. Race Conditions bei Order-Erstellung
5. Race Conditions bei Payment-Updates
6. Undefined tenantId Handling
7. Invoice-Erstellung außerhalb Transaktion
8. JSON-Parsing-Fehlerbehandlung
9. Rundungsfehler bei Geldbeträgen
10. Webhook-Validierung
11. Tenant-Resolution-Fehlerbehandlung

### 🟢 NIEDRIG (Nice to have)
12. Performance-Optimierungen
13. Validierungs-Verbesserungen

---

## Empfohlene Maßnahmen

1. **Sofort:**
   - Tenant-Parameter zu allen Service-Methoden hinzufügen
   - Tenant-Prüfungen in Controllern implementieren
   - Unit-Tests für Multi-Tenancy-Isolation schreiben

2. **Kurzfristig:**
   - Unique Constraints für (source, source_order_id, tenant_id)
   - Transaktionen für kritische Operationen
   - Retry-Mechanismen für fehlgeschlagene Invoice-Erstellung

3. **Mittelfristig:**
   - Decimal-Bibliothek für Geldbeträge
   - Webhook-Status-Tracking
   - Umfassende Validierung von Webhook-Daten

4. **Langfristig:**
   - Performance-Optimierungen
   - Monitoring und Alerting für Edge Cases
   - Automatisierte Tests für Edge Cases

---

## Test-Strategie für Edge Cases

1. **Unit Tests:**
   - Null/Undefined-Inputs
   - Ungültige JSON-Daten
   - Zirkuläre Referenzen

2. **Integration Tests:**
   - Race Conditions (parallele Requests)
   - Multi-Tenancy-Isolation
   - Webhook-Idempotenz

3. **E2E Tests:**
   - Komplette Payment-Flows
   - Webhook-Verarbeitung
   - Fehlerbehandlung

---

**Nächste Schritte:**
1. Prioritätenliste mit Team besprechen
2. Tickets für kritische Edge Cases erstellen
3. Test-Suite für Edge Cases erweitern
4. Code-Review-Prozess um Edge-Case-Checks erweitern

