# Domain-Konsolidierung: 12 → 6 Core Domains

## Übersicht

Die aktuelle Architektur hat 12 separate Domains. Diese werden zu 6 fokussierten Core Domains konsolidiert.

## Aktuelle Struktur (12 Domains)

```
src/domains/
├── checkout/      # Checkout-Sessions
├── customer/      # Kunden + GDPR
├── invoice/       # Rechnungen
├── ledger/        # Buchhaltungs-Einträge
├── order/         # Bestellungen
├── payment/       # Zahlungen
├── product/       # Produkte
├── provider/      # Payment-Provider-Konfiguration
├── statement/     # Abrechnungen
├── stats/         # Statistiken
├── tax/           # Steuereinstellungen
├── tenant/        # Multi-Tenancy
└── woocommerce/   # WooCommerce-Sync
```

## Ziel-Struktur (6 Core Domains)

```
src/domains/
├── order/         # Bestellungen (unverändert)
├── payment/       # Zahlungen + Checkout + Provider
├── invoice/       # Rechnungen + Ledger + Statement + Tax
├── product/       # Produkte (unverändert)
├── customer/      # Kunden + GDPR (unverändert)
├── tenant/        # Multi-Tenancy (unverändert)
└── integration/   # WooCommerce + weitere Integrationen
```

---

## Konsolidierungs-Details

### 1. payment/ (Zahlungen)

**Übernimmt:**
- `checkout/` - Checkout-Sessions sind Teil des Payment-Flows
- `provider/` - Provider-Konfiguration gehört zu Payments

**Neue Struktur:**
```
payment/
├── models/
│   ├── payment.interface.ts
│   ├── payment-status.enum.ts
│   ├── checkout.interface.ts        # von checkout/
│   ├── checkout-status.enum.ts      # von checkout/
│   └── provider.interface.ts        # von provider/
├── repositories/
│   ├── payment-status-history.repository.ts
│   └── provider.repository.ts       # von provider/
└── services/
    ├── payment.service.ts
    ├── checkout.service.ts          # von checkout/
    └── provider.service.ts          # von provider/
```

**Tenant-Isolation:** ✅ Alle Zahlungen, Checkouts und Provider-Configs sind per Tenant isoliert.

---

### 2. invoice/ (Rechnungen)

**Übernimmt:**
- `ledger/` - Buchhaltungs-Einträge gehören zu Rechnungen
- `statement/` - Abrechnungen sind ähnlich wie Rechnungen
- `tax/` - Steuereinstellungen gehören zu Rechnungen

**Neue Struktur:**
```
invoice/
├── models/
│   ├── invoice.interface.ts
│   ├── invoice-template.interface.ts
│   ├── ledger-entry.interface.ts    # von ledger/
│   ├── statement.interface.ts       # von statement/
│   └── tax-settings.interface.ts    # von tax/
├── repositories/
│   ├── invoice.repository.ts
│   ├── invoice-template.repository.ts
│   ├── ledger.repository.ts         # von ledger/
│   └── tax-settings.repository.ts   # von tax/
└── services/
    ├── invoice.service.ts
    ├── pdf.service.ts
    ├── datev-export.service.ts
    ├── ledger.service.ts            # von ledger/
    ├── statement.service.ts         # von statement/
    ├── statement-pdf.service.ts     # von statement/
    └── tax-settings.service.ts      # von tax/
```

**Tenant-Isolation:** ✅ Alle Rechnungen, Ledger-Einträge, Statements und Tax-Settings sind per Tenant isoliert.

---

### 3. integration/ (Integrationen)

**Übernimmt:**
- `woocommerce/` - WooCommerce-Sync
- Zukünftige Integrationen (Shopify, etc.)

**Neue Struktur:**
```
integration/
├── woocommerce/
│   └── services/
│       └── woocommerce-sync.service.ts
├── shopify/       # Zukünftig
└── stripe/        # adapters/ bleibt, hier nur Sync-Logik
```

**Tenant-Isolation:** ✅ Integrationen sind per Tenant isoliert.

---

### 4. Unveränderte Domains

| Domain | Begründung |
|--------|-----------|
| `order/` | Klar definierter Bounded Context |
| `product/` | Klar definierter Bounded Context |
| `customer/` | Enthält Kunden + GDPR, gut isoliert |
| `tenant/` | Multi-Tenancy Verwaltung, core Infrastructure |

---

## Tenant-Isolation Pattern

Alle Domains verwenden das neue **BaseRepository** mit automatischer Tenant-Isolation:

```typescript
// src/infrastructure/database/base.repository.ts
export abstract class BaseRepository<T extends BaseEntity> {
  protected getQuery(ctx?: TenantContext): Knex.QueryBuilder {
    let query = db(this.tableName);
    
    // Automatische Tenant-Isolation
    if (ctx?.tenantId && !ctx.isPlatformAdmin) {
      query = query.where(`${this.tableName}.tenant_id`, ctx.tenantId);
    }
    
    return query;
  }
}

// Verwendung in Services
class OrderService {
  async getOrders(tenantId: string) {
    return this.orderRepository.findAll({ tenantId });
  }
}
```

### TenantContext Interface

```typescript
interface TenantContext {
  tenantId?: string;
  isPlatformAdmin?: boolean;  // Erlaubt Cross-Tenant Zugriff
}
```

---

## Migration Steps

### Phase 1: Infrastructure (✅ Erledigt)
- [x] BaseRepository erstellt
- [x] TenantContext Interface definiert
- [x] Unified Auth Middleware

### Phase 2: Domain-Konsolidierung (Empfohlen)
1. [ ] `checkout/` → `payment/`
2. [ ] `provider/` → `payment/`
3. [ ] `ledger/` → `invoice/`
4. [ ] `statement/` → `invoice/`
5. [ ] `tax/` → `invoice/`
6. [ ] `woocommerce/` → `integration/`
7. [ ] `stats/` → Entscheiden: eigenständig oder utils?

### Phase 3: Cleanup
- [ ] Leere Domain-Ordner entfernen
- [ ] Import-Pfade aktualisieren
- [ ] Tests anpassen

---

## Vorteile der Konsolidierung

1. **Weniger Ordner-Navigation** - 50% weniger Top-Level Domains
2. **Klarere Bounded Contexts** - Zusammengehöriges in einem Ordner
3. **Einfachere Imports** - `import { PaymentService, CheckoutService } from '../payment'`
4. **Konsistente Tenant-Isolation** - BaseRepository Pattern überall
5. **Bessere Wartbarkeit** - Weniger Dateien zu verwalten

---

## Entscheidung: Stats Domain

**Option A: Eigenständige Domain behalten**
- Pro: Klare Trennung von Analytics
- Pro: Einfache Erweiterung

**Option B: In utils/ verschieben**
- Pro: Keine "echte" Domain mit Entities
- Pro: Ist nur eine Aggregation anderer Daten

**Empfehlung:** Option A - Stats als eigenständige Domain behalten, da es spezifische Geschäftslogik für Reporting enthält.

---

## Hinweis

Diese Konsolidierung ist ein größeres Refactoring (geschätzt 3-5 Tage). Es wird empfohlen, dies in einem separaten Feature-Branch durchzuführen und gründlich zu testen.

