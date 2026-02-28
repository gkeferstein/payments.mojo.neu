# Monitoring Setup

**Datum:** 2024-12-19  
**Status:** ✅ Implementiert

## Übersicht

Das Monitoring-System wurde vollständig implementiert und bietet umfassende Performance-Überwachung für die Anwendung.

## Implementierte Features

### 1. Query Performance Monitoring ✅

**Datei:** `src/infrastructure/monitoring/query-performance.ts`

- **Slow Query Detection:** Automatische Erkennung von langsamen Queries (Standard: > 100ms)
- **Query History:** Letzte 1000 Queries werden gespeichert
- **Slow Query Tracking:** Letzte 100 langsame Queries werden separat gespeichert
- **Statistiken:** Total Queries, Durchschnitt, Min/Max, Fehlerrate

**Konfiguration:**
```bash
SLOW_QUERY_THRESHOLD_MS=100  # Threshold für langsame Queries
```

### 2. Erweiterte Metriken ✅

**Datei:** `src/infrastructure/monitoring/metrics.ts`

- **HTTP Request Metriken:** Response Times, Request Counts, Error Rates
- **Database Query Metriken:** Query Duration, Error Counts
- **Percentile Tracking:** P50, P95, P99 für Response Times

### 3. Health Check Endpoint ✅

**Endpoint:** `GET /health`

**Erweiterte Features:**
- Database Connection Check
- Connection Pool Status
- Query Performance Statistics
- System Metrics (Memory, CPU, Uptime)
- Response Time Tracking

**Beispiel Response:**
```json
{
  "status": "ok",
  "service": "order-hub",
  "version": "0.4.0",
  "timestamp": "2024-12-19T...",
  "uptime": 3600,
  "environment": "production",
  "checks": {
    "database": {
      "status": "ok",
      "responseTime": 2
    }
  },
  "metrics": {
    "database": {
      "pool": { "total": 10, "idle": 8, "active": 2 },
      "queries": {
        "totalQueries": 1000,
        "avgDuration": 5.2,
        "slowQueries": 3
      }
    },
    "http": {
      "requests": { "count": 5000, "avg": 12.5 },
      "errors": { "count": 2 }
    }
  },
  "responseTime": 15
}
```

### 4. Monitoring API Endpoints ✅

**Base Path:** `/api/v1/monitoring`

Alle Endpoints erfordern Authentifizierung.

#### GET /api/v1/monitoring/performance

Detaillierte Performance-Metriken:
- HTTP Request Statistics
- Database Query Statistics
- Slow Queries (konfigurierbar, Standard: 20)
- Connection Pool Status
- System Metrics

#### GET /api/v1/monitoring/queries

Letzte Datenbank-Queries:
- SQL (begrenzt auf 500 Zeichen)
- Duration
- Timestamp
- Errors

**Query Parameter:**
- `limit` - Anzahl der Queries (Standard: 50)

#### GET /api/v1/monitoring/slow-queries

Langsame Queries:
- SQL (begrenzt auf 500 Zeichen)
- Duration
- Timestamp
- Errors

**Query Parameter:**
- `limit` - Anzahl der Queries (Standard: 20)

#### POST /api/v1/monitoring/reset

Reset aller Monitoring-Statistiken (Admin only)

### 5. Database Connection Monitoring ✅

**Datei:** `src/infrastructure/database/connection.ts`

- **Query Tracking:** Automatisches Tracking aller Datenbank-Queries
- **Error Tracking:** Separate Verfolgung von Query-Fehlern
- **Pool Status:** Connection Pool Metriken (Total, Idle, Active, Waiting)
- **Periodic Logging:** Pool Status wird alle 5 Minuten geloggt (Production)

## Konfiguration

### Environment Variables

```bash
# Query Performance
SLOW_QUERY_THRESHOLD_MS=100  # Threshold für langsame Queries (ms)

# Metrics Logging
LOG_METRICS=true  # Log alle Metriken (für Debugging)

# Database Debug
DB_DEBUG=true  # Log alle Queries (Development)
```

## Verwendung

### Health Check (Public)

```bash
curl http://localhost:3000/health
```

### Performance Metrics (Authenticated)

```bash
curl -H "Authorization: Bearer YOUR_API_KEY" \
  http://localhost:3000/api/v1/monitoring/performance
```

### Slow Queries (Authenticated)

```bash
curl -H "Authorization: Bearer YOUR_API_KEY" \
  http://localhost:3000/api/v1/monitoring/slow-queries?limit=10
```

### Metrics Endpoint (Authenticated)

```bash
curl -H "Authorization: Bearer YOUR_API_KEY" \
  http://localhost:3000/metrics
```

## Integration mit externen Monitoring-Tools

### Prometheus (Zukünftig)

Das aktuelle System kann einfach zu Prometheus-Metriken erweitert werden:

```typescript
// Beispiel: Prometheus Export
app.get('/metrics/prometheus', (req, res) => {
  res.set('Content-Type', 'text/plain');
  res.send(`
# HELP http_requests_total Total HTTP requests
# TYPE http_requests_total counter
http_requests_total{method="GET",path="/api/v1/orders"} 1000

# HELP db_query_duration_ms Database query duration
# TYPE db_query_duration_ms histogram
db_query_duration_ms_bucket{le="10"} 500
db_query_duration_ms_bucket{le="50"} 800
db_query_duration_ms_bucket{le="100"} 950
  `);
});
```

### Grafana Dashboard

Empfohlene Metriken für Grafana:
- HTTP Request Rate
- HTTP Response Time (P50, P95, P99)
- Database Query Duration
- Slow Query Count
- Connection Pool Usage
- Error Rate

## Best Practices

1. **Slow Query Threshold:** Anpassen basierend auf Anwendungsanforderungen
   - Development: 100ms
   - Production: 50ms (für kritische Endpoints)

2. **Query History:** Begrenzt auf 1000 Queries um Memory-Verbrauch zu kontrollieren

3. **SQL Sanitization:** Sensitive Daten werden automatisch aus Logs entfernt

4. **Monitoring Frequency:** 
   - Health Check: Alle 30 Sekunden (Docker)
   - Pool Status: Alle 5 Minuten (Production)
   - Metrics Export: On-Demand oder alle 15 Sekunden

## Nächste Schritte

1. ✅ Query Performance Monitoring implementiert
2. ✅ Health Check erweitert
3. ✅ Monitoring API Endpoints erstellt
4. ⏳ Prometheus Integration (optional)
5. ⏳ Grafana Dashboard (optional)
6. ⏳ Alerting Rules (optional)

## Troubleshooting

### Queries werden nicht getrackt

- Prüfe ob `DB_DEBUG=true` gesetzt ist (für Development)
- Prüfe ob Query-Performance-Monitor korrekt initialisiert ist
- Prüfe Logs für Fehler

### Health Check schlägt fehl

- Prüfe Database Connection
- Prüfe Connection Pool Status
- Prüfe Logs für Details

### Slow Queries werden nicht erkannt

- Prüfe `SLOW_QUERY_THRESHOLD_MS` Setting
- Prüfe ob Queries tatsächlich langsam sind (> Threshold)
- Prüfe Query History




