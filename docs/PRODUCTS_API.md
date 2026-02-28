# Products API - payments.mojo

Vollständige Dokumentation der Products API für die Produktverwaltung mit Entitlement-Mapping.

**Letzte Aktualisierung:** 2025-12-28

---

## Übersicht

Die Products API ermöglicht die Verwaltung von Produkten, die über verschiedene Kanäle verkauft werden können. Jedes Produkt kann mit Entitlements verknüpft werden, die definieren, welche Ressourcen ein User nach dem Kauf erhält.

### Basis-URL

```
/api/v1/products
```

### Authentifizierung

Alle Endpoints erfordern API-Key Authentifizierung:

```
Authorization: Bearer <api-key>
```

---

## Datenmodelle

### Product

| Feld | Typ | Beschreibung |
|------|-----|--------------|
| `id` | string (UUID) | Eindeutige ID |
| `tenant_id` | string \| null | Tenant-Zuordnung (null = global) |
| `name` | string | Produktname |
| `description` | string \| null | Beschreibung |
| `sku` | string \| null | Artikelnummer (unique pro Tenant) |
| `stripe_product_id` | string \| null | Stripe Product ID |
| `stripe_price_id` | string \| null | Stripe Price ID |
| `product_type` | enum | `one_time` oder `subscription` |
| `billing_interval` | enum \| null | `month` oder `year` (nur bei subscription) |
| `price` | number | Preis in kleinster Währungseinheit (Cent) |
| `currency` | string | Währungscode (default: EUR) |
| `status` | enum | `draft`, `active`, `archived` |
| `metadata` | object | Zusätzliche Metadaten |
| `created_at` | datetime | Erstellungsdatum |
| `updated_at` | datetime | Aktualisierungsdatum |

### Product Type

| Wert | Beschreibung |
|------|--------------|
| `one_time` | Einmaliger Kauf |
| `subscription` | Abonnement mit wiederkehrender Zahlung |

### Billing Interval

| Wert | Beschreibung |
|------|--------------|
| `month` | Monatliche Abrechnung |
| `year` | Jährliche Abrechnung |

### Product Status

| Wert | Beschreibung |
|------|--------------|
| `draft` | Entwurf - nicht käuflich |
| `active` | Aktiv - kann gekauft werden |
| `archived` | Archiviert - nicht mehr verfügbar |

### Resource Type (für Entitlements)

| Wert | Beschreibung |
|------|--------------|
| `course` | Kurs |
| `membership` | Mitgliedschaft |
| `bundle` | Produktpaket |
| `service` | Dienstleistung |
| `feature` | Feature/Funktion |

---

## Endpoints

### 1. Produkte auflisten

```http
GET /api/v1/products
```

**Query Parameter:**

| Parameter | Typ | Default | Beschreibung |
|-----------|-----|---------|--------------|
| `status` | enum | - | Filter nach Status |
| `product_type` | enum | - | Filter nach Typ |
| `limit` | number | 50 | Max. Anzahl (1-100) |
| `offset` | number | 0 | Pagination Offset |

**Response:**

```json
{
  "success": true,
  "data": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "tenant_id": "tenant-123",
      "name": "Premium Kurs",
      "description": "Vollständiger Premium-Kurs",
      "sku": "COURSE-PREMIUM-001",
      "stripe_product_id": "prod_xxx",
      "stripe_price_id": "price_xxx",
      "product_type": "one_time",
      "billing_interval": null,
      "price": 9900,
      "currency": "EUR",
      "status": "active",
      "metadata": {},
      "created_at": "2025-01-01T00:00:00.000Z",
      "updated_at": "2025-01-01T00:00:00.000Z"
    }
  ],
  "meta": {
    "limit": 50,
    "offset": 0
  }
}
```

---

### 2. Produkt abrufen

```http
GET /api/v1/products/:id
```

Gibt das Produkt mit allen verknüpften Entitlements zurück.

**Response:**

```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "tenant_id": "tenant-123",
    "name": "Premium Kurs",
    "description": "Vollständiger Premium-Kurs",
    "sku": "COURSE-PREMIUM-001",
    "product_type": "one_time",
    "price": 9900,
    "currency": "EUR",
    "status": "active",
    "metadata": {},
    "entitlements": [
      {
        "id": "ent-001",
        "resource_type": "course",
        "resource_id": "course-123",
        "duration_days": null,
        "quantity": 1
      }
    ],
    "created_at": "2025-01-01T00:00:00.000Z",
    "updated_at": "2025-01-01T00:00:00.000Z"
  }
}
```

**Error Responses:**

| Status | Code | Beschreibung |
|--------|------|--------------|
| 404 | `PRODUCT_NOT_FOUND` | Produkt existiert nicht |
| 403 | `FORBIDDEN` | Kein Zugriff auf Tenant-Produkt |

---

### 3. Produkt erstellen

```http
POST /api/v1/products
```

**Request Body:**

```json
{
  "name": "Premium Kurs",
  "description": "Vollständiger Premium-Kurs",
  "sku": "COURSE-PREMIUM-001",
  "stripe_product_id": "prod_xxx",
  "stripe_price_id": "price_xxx",
  "product_type": "one_time",
  "price": 9900,
  "currency": "EUR",
  "status": "draft",
  "metadata": {
    "category": "education"
  }
}
```

**Pflichtfelder:**
- `name` (string, max 255)
- `price` (number, >= 0)

**Optionale Felder:**
- `description` (string)
- `sku` (string, max 255, unique pro Tenant)
- `stripe_product_id` (string)
- `stripe_price_id` (string)
- `product_type` (default: `one_time`)
- `billing_interval` (nur bei subscription)
- `currency` (default: `EUR`)
- `status` (default: `draft`)
- `metadata` (object)

**Response (201 Created):**

```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "tenant_id": "tenant-123",
    "name": "Premium Kurs",
    ...
  }
}
```

**Error Responses:**

| Status | Code | Beschreibung |
|--------|------|--------------|
| 400 | `VALIDATION_ERROR` | Ungültige Eingabedaten |
| 409 | `DUPLICATE_SKU` | SKU existiert bereits |

---

### 4. Produkt aktualisieren

```http
PUT /api/v1/products/:id
```

**Request Body:**

```json
{
  "name": "Premium Kurs V2",
  "price": 12900,
  "status": "active"
}
```

Alle Felder sind optional. Nur die angegebenen Felder werden aktualisiert.

**Response:**

```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "name": "Premium Kurs V2",
    "price": 12900,
    "status": "active",
    ...
  }
}
```

**Error Responses:**

| Status | Code | Beschreibung |
|--------|------|--------------|
| 404 | `PRODUCT_NOT_FOUND` | Produkt existiert nicht |
| 403 | `FORBIDDEN` | Kein Zugriff auf Tenant-Produkt |
| 409 | `DUPLICATE_SKU` | SKU existiert bereits |

---

### 5. Produkt archivieren (löschen)

```http
DELETE /api/v1/products/:id
```

Soft-Delete: Setzt Status auf `archived`.

**Response:**

```json
{
  "success": true,
  "message": "Product archived successfully"
}
```

---

### 6. Produkt aktivieren

```http
POST /api/v1/products/:id/activate
```

Setzt Status von `draft` auf `active`.

**Response:**

```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "status": "active",
    ...
  }
}
```

---

### 7. Produkt-Entitlements abrufen

```http
GET /api/v1/products/:id/entitlements
```

**Response:**

```json
{
  "success": true,
  "data": [
    {
      "id": "ent-001",
      "product_id": "550e8400-e29b-41d4-a716-446655440000",
      "resource_type": "course",
      "resource_id": "course-123",
      "duration_days": null,
      "quantity": 1,
      "created_at": "2025-01-01T00:00:00.000Z"
    }
  ]
}
```

---

### 8. Produkt-Entitlements setzen

```http
PUT /api/v1/products/:id/entitlements
```

Ersetzt alle bestehenden Entitlements des Produkts.

**Request Body:**

```json
{
  "entitlements": [
    {
      "resource_type": "course",
      "resource_id": "course-123",
      "duration_days": 365,
      "quantity": 1
    },
    {
      "resource_type": "feature",
      "resource_id": "premium-support",
      "duration_days": null,
      "quantity": 1
    }
  ]
}
```

**Entitlement Felder:**

| Feld | Typ | Beschreibung |
|------|-----|--------------|
| `resource_type` | enum | Art der Ressource (course, membership, etc.) |
| `resource_id` | string | ID der Ressource im externen System |
| `duration_days` | number \| null | Gültigkeit in Tagen (null = unbegrenzt) |
| `quantity` | number | Anzahl (default: 1) |

**Response:**

```json
{
  "success": true,
  "data": [
    {
      "id": "ent-new-001",
      "product_id": "550e8400-e29b-41d4-a716-446655440000",
      "resource_type": "course",
      "resource_id": "course-123",
      "duration_days": 365,
      "quantity": 1
    },
    ...
  ]
}
```

---

## Beispiele

### Subscription-Produkt erstellen

```bash
curl -X POST http://localhost:3000/api/v1/products \
  -H "Authorization: Bearer $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Premium Mitgliedschaft",
    "description": "Monatliche Premium-Mitgliedschaft",
    "product_type": "subscription",
    "billing_interval": "month",
    "price": 2999,
    "status": "active"
  }'
```

### Produkt mit Entitlements

```bash
# 1. Produkt erstellen
curl -X POST http://localhost:3000/api/v1/products \
  -H "Authorization: Bearer $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Komplett-Paket",
    "price": 19900
  }'

# 2. Entitlements hinzufügen
curl -X PUT http://localhost:3000/api/v1/products/{id}/entitlements \
  -H "Authorization: Bearer $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "entitlements": [
      {"resource_type": "course", "resource_id": "course-1"},
      {"resource_type": "course", "resource_id": "course-2"},
      {"resource_type": "membership", "resource_id": "premium", "duration_days": 365}
    ]
  }'

# 3. Produkt aktivieren
curl -X POST http://localhost:3000/api/v1/products/{id}/activate \
  -H "Authorization: Bearer $API_KEY"
```

---

## Tenant-Isolation

- **Platform Admins** können alle Produkte sehen und bearbeiten
- **Tenant Admins** können nur Produkte ihres Tenants sehen
- **Global Products** (`tenant_id: null`) sind für alle Tenants sichtbar

---

## Integration mit Stripe

Produkte können mit Stripe verknüpft werden:

1. `stripe_product_id` - Referenz zum Stripe Product
2. `stripe_price_id` - Referenz zum Stripe Price

Diese IDs werden für Checkout Sessions und Payment Intents verwendet.

---

## Siehe auch

- [Entitlements API](ENTITLEMENTS_API.md) - User-Berechtigungen
- [Order-Invoice Flow](ORDER_INVOICE_FLOW.md) - Automatische Entitlement-Vergabe
- [STATUS.md](STATUS.md) - Implementierungsstatus




