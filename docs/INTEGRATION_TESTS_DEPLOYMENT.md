# Integration Tests im Deployment-Prozess

## Aktuelle Situation

### ✅ Was funktioniert:
- **Unit Tests** werden in CI/CD ausgeführt (mit Datenbank in `ci-staging.yml`)
- **Integration Tests** haben ein DB-Check-Pattern (siehe `order-payment-matching.test.ts`)
- Datenbank-Service ist in `ci-staging.yml` bereits konfiguriert

### ⚠️ Probleme:

1. **`ci-pr.yml`** (Pull Requests):
   - Führt `npm test` aus (alle Tests inkl. Integration Tests)
   - **OHNE Datenbank** konfiguriert
   - ❌ Integration Tests schlagen fehl, da keine DB verfügbar ist

2. **`ci-staging.yml`** (Staging Deployment):
   - Führt nur `tests/unit` aus
   - ✅ Hat PostgreSQL-Datenbank
   - ❌ Integration Tests werden **nicht ausgeführt**

3. **`terminal-integration.test.ts`**:
   - ❌ Hat **keinen DB-Check** wie `order-payment-matching.test.ts`
   - Crasht, wenn DB nicht verfügbar ist (statt Tests zu skippen)

## Auswirkungen auf den Deployment-Prozess

### 🔴 Kritisches Problem:

**Pull Request Pipeline (`ci-pr.yml`)** würde aktuell **fehlschlagen**, wenn Integration Tests ausgeführt werden, da:
- `continue-on-error: false` gesetzt ist
- Keine Datenbank vorhanden ist
- `terminal-integration.test.ts` keinen DB-Check hat

### 🟡 Verbesserungspotenzial:

**Staging Pipeline (`ci-staging.yml`)** könnte Integration Tests ausführen, da:
- Datenbank bereits vorhanden ist
- Aber Migrationen müssen vorher ausgeführt werden

## Empfehlungen

### Option 1: DB-Check für alle Integration Tests (✅ Empfohlen)

**Kurzfristige Lösung** - Minimal invasive Änderung:

1. **`terminal-integration.test.ts`** mit DB-Check versehen (wie `order-payment-matching.test.ts`)
   - Tests werden automatisch geskippt, wenn DB nicht verfügbar
   - Funktioniert in allen Umgebungen (mit und ohne DB)

**Vorteile:**
- ✅ Funktioniert sofort in allen CI/CD Pipelines
- ✅ Keine Pipeline-Änderungen nötig
- ✅ Tests können optional ausgeführt werden
- ✅ Keine Breaking Changes

**Nachteile:**
- ⚠️ Integration Tests werden in PR-Pipeline übersprungen
- ⚠️ Keine automatische Validierung der Integration Tests

### Option 2: Integration Tests in separatem Job (🟢 Langfristig)

**Beste Lösung** - Separate Integration Test Pipeline:

1. **Neuer Job in `ci-staging.yml`**: `integration-tests`
   - Läuft parallel zu Unit Tests
   - Hat eigene PostgreSQL-Datenbank
   - Führt Migrationen aus
   - Führt `tests/integration` aus

2. **`ci-pr.yml`**:
   - Option A: Integration Tests skippen (DB-Check Pattern)
   - Option B: Integration Test Job hinzufügen (längere Laufzeit)

**Vorteile:**
- ✅ Integration Tests werden automatisch validiert
- ✅ Bessere Test-Abdeckung
- ✅ Frühe Fehlererkennung

**Nachteile:**
- ⚠️ Längere Pipeline-Laufzeit
- ⚠️ Mehr Ressourcen-Verbrauch

### Option 3: Migrationen in CI/CD ausführen (🔵 Erweitert)

**Für umfassende Integration Tests:**

1. **Migration Step** in CI/CD Pipeline:
   - Führt `npm run migrate` aus
   - Vor Integration Tests
   - In separater DB (nicht Production!)

**Vorteile:**
- ✅ Vollständige Schema-Validierung
- ✅ Migration-Tests automatisiert

**Nachteile:**
- ⚠️ Komplexer Setup
- ⚠️ Langsamere Pipeline

## Sofortmaßnahme (Empfohlen)

**`terminal-integration.test.ts` mit DB-Check versehen:**

```typescript
const isDatabaseAvailable = async (): Promise<boolean> => {
  try {
    const testConnection = await db.raw('SELECT 1');
    return testConnection !== null;
  } catch (error) {
    return false;
  }
};

describe('Stripe Terminal Integration', () => {
  beforeAll(async () => {
    const dbAvailable = await isDatabaseAvailable();
    if (!dbAvailable) {
      console.log('⚠️ Database not available, skipping integration tests');
      return;
    }
  });
  // ... rest of tests
});
```

**Dies stellt sicher, dass:**
- ✅ PR-Pipeline nicht fehlschlägt
- ✅ Tests optional in Umgebungen mit DB laufen
- ✅ Konsistentes Pattern mit anderen Integration Tests

## Langfristige Verbesserung

**Integration Test Job in `ci-staging.yml` hinzufügen:**

```yaml
integration-tests:
  name: Integration Tests
  runs-on: ubuntu-latest
  services:
    postgres:
      image: postgres:15-alpine
      env:
        POSTGRES_DB: test_order_hub
        POSTGRES_USER: test_user
        POSTGRES_PASSWORD: test_password
      # ... health check config
  steps:
    - name: Setup Test Database
      # ... DB setup
    
    - name: Run Migrations
      run: npm run migrate
    
    - name: Run Integration Tests
      run: npm test -- tests/integration
```

## Zusammenfassung

**Aktuell:** Integration Tests werden nicht konsistent ausgeführt und können Pipelines zum Fehlschlagen bringen.

**Sofortmaßnahme:** DB-Check Pattern in `terminal-integration.test.ts` implementieren.

**Langfristig:** Integration Test Job in CI/CD Pipeline hinzufügen für automatische Validierung.









