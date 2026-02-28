# Datenbank-Anforderungen für Tests

## Übersicht

Die Datenbank-Anforderungen unterscheiden sich je nach Test-Typ und Ausführungsumgebung:

## Test-Typen

### 1. Unit-Tests
- **Benötigen KEINE Datenbank** ✅
- Verwenden Mocks für Datenbankzugriffe
- Laufen immer durch (auch ohne DB)

### 2. Integration-Tests
- **Benötigen eine Datenbank** ⚠️
- Testen echte DB-Interaktionen
- Werden automatisch übersprungen, wenn keine DB verfügbar ist

## Ausführungsumgebungen

### 🏠 Lokale Entwicklung

**Datenbank erforderlich:** Ja (für Integration-Tests)

**Setup:**
```bash
# Starte lokale Datenbank via Docker Compose
docker-compose -f docker-compose.local.yml up -d postgres

# Oder verwende eine lokale PostgreSQL-Instanz
# Setze Umgebungsvariablen:
export DB_HOST=localhost
export DB_PORT=5432
export DB_NAME=test_order_hub
export DB_USER=test_user
export DB_PASSWORD=test_password
export DB_SSL=false
```

**Tests ausführen:**
```bash
# Unit-Tests (keine DB nötig)
npm test -- tests/unit

# Integration-Tests (DB nötig)
npm test -- tests/integration
```

### 🔄 PR-Pipeline (GitHub Actions)

**Datenbank verfügbar:** ❌ Nein

**Aktueller Status:**
- Die PR-Pipeline (`ci-pr.yml`) hat **keinen PostgreSQL-Service**
- Integration-Tests werden automatisch übersprungen ✅
- Unit-Tests laufen durch (verwenden Mocks)

**Warum keine DB in PR-Pipeline?**
- Schnellere Pipeline-Ausführung
- Keine zusätzlichen Ressourcen nötig
- Unit-Tests reichen für PR-Validierung

### 🚀 Staging-Pipeline (GitHub Actions)

**Datenbank verfügbar:** ✅ Ja

**Aktueller Status:**
- Die Staging-Pipeline (`ci-staging.yml`) hat einen **PostgreSQL-Service** (Zeilen 86-99)
- Wird für Backend Unit-Tests verwendet
- Integration-Tests laufen dort aktuell nicht (nur Unit-Tests)

**PostgreSQL-Service Konfiguration:**
```yaml
services:
  postgres:
    image: postgres:15-alpine
    env:
      POSTGRES_DB: test_order_hub
      POSTGRES_USER: test_user
      POSTGRES_PASSWORD: test_password
    ports:
      - 5432:5432
```

### 🌐 Staging-Server (Deployment)

**Datenbank verfügbar:** ✅ Ja (Production-DB)

**Hinweis:**
- Das ist die **echte Staging-Datenbank**
- Wird für Deployment verwendet, **NICHT für Tests**
- Tests sollten dort nicht laufen

## Empfehlungen

### Für lokale Entwicklung:
1. ✅ Starte lokale DB via Docker Compose
2. ✅ Führe Integration-Tests lokal aus
3. ✅ Stelle sicher, dass alle Tests lokal durchlaufen

### Für PR-Pipeline:
1. ✅ Aktueller Zustand ist korrekt
2. ✅ Integration-Tests werden übersprungen (keine DB)
3. ✅ Unit-Tests validieren Code-Qualität

### Optional: Integration-Tests in Staging-Pipeline
Falls gewünscht, könnten Integration-Tests auch in der Staging-Pipeline laufen:
- Staging-Pipeline hat bereits einen PostgreSQL-Service
- Integration-Tests könnten dort zusätzlich ausgeführt werden
- Würde Pipeline-Zeit erhöhen (~5-10 Minuten)

## Zusammenfassung

| Umgebung | DB verfügbar? | Unit-Tests | Integration-Tests |
|----------|---------------|------------|-------------------|
| **Lokal** | ✅ Ja (via Docker) | ✅ Laufen | ✅ Laufen (wenn DB läuft) |
| **PR-Pipeline** | ❌ Nein | ✅ Laufen | ⏭️ Übersprungen |
| **Staging-Pipeline** | ✅ Ja (Service) | ✅ Laufen | ⏭️ Nicht ausgeführt |
| **Staging-Server** | ✅ Ja (Production) | ❌ Keine Tests | ❌ Keine Tests |

## Aktuelle Konfiguration

Die Integration-Tests prüfen automatisch, ob eine DB verfügbar ist:

```typescript
const isDatabaseAvailable = async (): Promise<boolean> => {
  try {
    const testConnection = await db.raw('SELECT 1');
    return testConnection !== null;
  } catch (error) {
    return false;
  }
};
```

Wenn keine DB verfügbar ist, werden die Tests mit `describe.skip()` übersprungen.









