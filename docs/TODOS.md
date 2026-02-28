# TODOs und geplante Features

Dieses Dokument listet alle TODOs im Code auf und erklärt den Status.

## 🔴 Kritische TODOs (müssen implementiert werden)

### 1. Payment Service Implementierung
**Datei:** `src/api/v1/payments/payments.controller.ts`

**Status:** Teilweise implementiert - Endpoints geben 501/404 zurück

**TODOs:**
- `paymentService.listPayments()` - Liste aller Payments
- `paymentService.getPaymentById()` - Payment nach ID abrufen
- `paymentService.createPayment()` - Neues Payment erstellen
- `paymentService.getPaymentsByOrderId()` - Payments für Order abrufen
- `paymentService.getPaymentHistory()` - Payment-Historie abrufen

**Priorität:** Hoch - Payment-Endpoints sind kritisch für Frontend

**Geschätzte Zeit:** 2-3 Tage

---

### 2. Payment Service Update-Methode
**Datei:** `src/domains/payment/services/payment.service.ts`

**Status:** Stub implementiert

**TODO:**
- `updatePayment()` - Vollständige Implementierung

**Priorität:** Mittel

**Geschätzte Zeit:** 1 Tag

---

## 🟡 Wichtige TODOs (sollten implementiert werden)

### 3. Clerk User Role/Tenant Mapping
**Datei:** `src/api/v1/auth/auth.controller.ts`

**Status:** Default-Rolle wird zurückgegeben

**TODO:**
- Lookup user role/tenant mapping in database by clerk_user_id
- Aktuell: Default role 'tenant_admin' wird zurückgegeben
- In Production: Mapping zwischen Clerk users und tenants/roles speichern

**Priorität:** Mittel - Funktioniert aktuell, aber nicht optimal

**Geschätzte Zeit:** 2 Tage

**Notiz:** Erfordert neue Tabelle `user_tenant_mappings` oder ähnlich

---

## 📝 Implementierungs-Notizen

### Payment Service
Die Payment-Service-Methoden sollten:
1. Tenant-Isolation beachten (tenant_admin sieht nur eigene Payments)
2. Validierung der Input-Parameter
3. Fehlerbehandlung mit AppError-Klassen
4. Logging für alle Operationen
5. Audit-Logging für kritische Operationen

### Clerk User Mapping
Für das Clerk User Mapping sollte:
1. Neue Tabelle `user_tenant_mappings` erstellt werden
2. Migration für bestehende Daten
3. Service-Methode zum Lookup
4. Caching für Performance

---

## ✅ Abgeschlossene TODOs

- (Keine bisher)

---

**Letzte Aktualisierung:** 2025-12-30
