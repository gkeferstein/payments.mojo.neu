# Cache Infrastructure

Redis-basierte Cache-Infrastruktur mit automatischem Fallback auf in-memory Cache.

## Übersicht

Die Cache-Infrastruktur bietet:
- **Multi-Tier Cache**: Redis (L2) → In-Memory (L1) → Database (L3)
- **Automatisches Fallback**: Falls Redis nicht verfügbar ist, wird automatisch in-memory Cache verwendet
- **Tag-basierte Invalidation**: Invalidiere Caches nach Tags (z.B. `tenant:123`)
- **Cache-Statistiken**: Hit-Rate, Miss-Rate, Eviction-Rate
- **Tenant-Isolation**: Automatische Cache-Isolation pro Tenant

## Konfiguration

### Environment Variables

```bash
# Redis Configuration (optional)
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
REDIS_DB=0
REDIS_KEY_PREFIX=payments:cache:

# Cache Type: 'auto' (try Redis, fallback to memory), 'redis' (require Redis), 'memory' (in-memory only)
CACHE_TYPE=auto

# Cache Default TTL in milliseconds (default: 300000 = 5 minutes)
CACHE_DEFAULT_TTL_MS=300000

# Enable fallback to in-memory cache if Redis unavailable (default: true)
CACHE_ENABLE_FALLBACK=true
```

### Docker Compose

Für lokale Entwicklung kann Redis einfach über Docker Compose hinzugefügt werden:

```yaml
services:
  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    volumes:
      - redis-data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 3s
      retries: 3
```

## Verwendung

### Einfache Cache-Operationen

```typescript
import { cache } from '@infrastructure/cache';

// Set value with TTL (1 minute)
await cache.set('user:123', userData, 60 * 1000);

// Get value
const user = await cache.get('user:123');

// Delete value
await cache.delete('user:123');
```

### Cache-aside Pattern

```typescript
import { getOrSet, CacheKeys } from '@infrastructure/cache/cache-helpers';

// Automatisch: Cache prüfen → Falls nicht vorhanden, fetchen → Cache setzen
const stats = await getOrSet(
  CacheKeys.stats('tenant-123', 'dashboard'),
  () => statsService.getDashboardStats({ tenant_id: 'tenant-123' }),
  60 * 1000, // 1 minute TTL
  ['tenant:tenant-123', 'tenant:tenant-123:stats'] // Tags für Invalidation
);
```

### Tag-basierte Invalidation

```typescript
import { invalidateTenantCache, invalidateTenantType } from '@infrastructure/cache/cache-helpers';

// Invalidiere alle Caches für einen Tenant
await invalidateTenantCache('tenant-123');

// Invalidiere nur bestimmte Typen für einen Tenant
await invalidateTenantType('tenant-123', ['orders', 'payments']);
```

### Cache-Key-Generatoren

```typescript
import { CacheKeys } from '@infrastructure/cache/cache-helpers';

// Tenant Cache Keys
const tenantKey = CacheKeys.tenant('tenant-123');
const orderKey = CacheKeys.order('tenant-123', 'order-456');
const paymentKey = CacheKeys.payment('tenant-123', 'payment-789');
const statsKey = CacheKeys.stats('tenant-123', 'dashboard');
```

## Cache-Statistiken

### Über Monitoring-API

```bash
curl -H "Authorization: Bearer YOUR_API_KEY" \
  http://localhost:3000/api/v1/monitoring/performance
```

Response enthält:
```json
{
  "cache": {
    "healthy": true,
    "stats": {
      "total": 1250,
      "valid": 1200,
      "expired": 50,
      "hitRate": 85.5,
      "missRate": 14.5,
      "evictionRate": 2.1
    }
  }
}
```

### Programmatisch

```typescript
import { cache } from '@infrastructure/cache';

const stats = await cache.getStats();
const isHealthy = await cache.isHealthy();
```

## Best Practices

### 1. Tenant-Isolation

**Immer Tenant-ID in Cache-Keys verwenden:**
```typescript
// ✅ Gut
const key = CacheKeys.order(tenantId, orderId);
await cache.set(key, order, 300000, [`tenant:${tenantId}`]);

// ❌ Schlecht - keine Tenant-Isolation
await cache.set(`order:${orderId}`, order);
```

### 2. Tags für Invalidation

**Tags immer mit Cache-Key setzen:**
```typescript
await cache.set(
  CacheKeys.order(tenantId, orderId),
  order,
  300000,
  [`tenant:${tenantId}`, `tenant:${tenantId}:orders`]
);
```

### 3. TTL wählen

**Kurze TTLs für häufig ändernde Daten:**
- Stats/Dashboard: 1-5 Minuten
- Tenant Config: 15-30 Minuten
- Products: 1 Stunde
- Static Data: 1 Tag

### 4. Cache-Invalidation

**Bei Updates automatisch invalidieren:**
```typescript
// Order wurde erstellt/aktualisiert
await createOrder(orderData);
// Invalidiere alle Order-Caches für diesen Tenant
await invalidateTenantType(tenantId, ['orders']);
```

## Fehlerbehandlung

Die Cache-Infrastruktur ist **resilient**:

- ✅ Falls Redis nicht verfügbar: Automatisches Fallback auf in-memory Cache
- ✅ Falls Redis-Verbindung abbricht: Automatisches Fallback ohne Fehler
- ✅ Keine Fehler bei Cache-Operationen: Falls Cache fehlschlägt, wird trotzdem weitergearbeitet

```typescript
// Diese Operation schlägt nie fehl (außer bei Programmierfehlern)
const value = await cache.get('key'); // Gibt null zurück, falls Cache nicht verfügbar
```

## Performance-Tipps

1. **Cache-Warming**: Wichtige Daten beim App-Start cachen
2. **Batch-Operations**: Mehrere Cache-Operationen parallel ausführen
3. **TTL-Optimierung**: Balance zwischen Cache-Hit-Rate und Datenaktualität
4. **Key-Prefixes**: Verwendung von Key-Prefixes für einfache Pattern-Deletion

## Monitoring

Cache-Statistiken werden automatisch im Health-Check und Monitoring-Endpoint angezeigt:

- Health Check: `/health` (enthält Cache-Status)
- Performance Metrics: `/api/v1/monitoring/performance` (detaillierte Cache-Stats)

## Migration von SimpleCache

### Vorher:
```typescript
import { simpleCache } from '@infrastructure/cache/simple-cache';

const stats = simpleCache.get('stats:dashboard:123');
if (!stats) {
  stats = await fetchStats();
  simpleCache.set('stats:dashboard:123', stats, 60000);
}
```

### Nachher:
```typescript
import { cache } from '@infrastructure/cache';
import { getOrSet, CacheKeys } from '@infrastructure/cache/cache-helpers';

const stats = await getOrSet(
  CacheKeys.stats('tenant-123', 'dashboard'),
  () => fetchStats(),
  60000,
  ['tenant:tenant-123', 'tenant:tenant-123:stats']
);
```

Die neue API ist vollständig kompatibel - alle Cache-Operationen sind async und unterstützen Tags.
