# Payments Backend Test Suite

## Test-Struktur

```
tests/
├── unit/                    # Unit Tests (≥80% Lines, ≥70% Branches)
├── integration/             # Integration Tests (≥70% critical paths)
├── e2e/                     # E2E Journeys (100% Tier-1)
│   └── tier1-journeys.test.ts
├── contract/                # Contract Tests (100% changed endpoints)
│   └── contract.test.ts
├── migration/               # Migration Tests (100% migrations)
│   └── migration.test.ts
├── performance/             # Performance Tests
│   ├── load-test.js        # Load test (k6)
│   ├── spike-test.js       # Spike test (k6)
│   └── soak-test.js        # Soak test (k6)
├── smoke/                   # Smoke Tests (< 5 Min)
│   └── smoke.test.ts
├── resilience/              # Resilience Tests
│   └── fault-injection.test.ts
├── security/                # Security Tests
│   └── authorization.test.ts
└── observability/           # Observability Tests
    └── observability.test.ts
```

## Test-Ausführung

### Alle Tests
```bash
npm test
```

### Mit Coverage
```bash
npm run test:coverage
```

### Spezifische Test-Suites
```bash
# Unit Tests
npm test -- tests/unit/

# Integration Tests
npm test -- tests/integration/

# E2E Tests
npm test -- tests/e2e/

# Contract Tests
npm test -- tests/contract/

# Migration Tests
npm test -- tests/migration/

# Smoke Tests
npm test -- tests/smoke/

# Security Tests
npm test -- tests/security/
```

### Performance Tests (k6)

```bash
# Load Test
k6 run tests/performance/load-test.js

# Spike Test
k6 run tests/performance/spike-test.js

# Soak Test (12h)
k6 run tests/performance/soak-test.js --duration 12h
```

## Coverage-Ziele

### Global
- Lines: ≥80%
- Branches: ≥70%
- Functions: ≥75%
- Statements: ≥80%

### Tier-1 Module
- Lines: ≥85%
- Branches: ≥90%
- Functions: ≥85%
- Statements: ≥85%

## Test-Daten

Test-Daten werden automatisch erstellt und nach Tests aufgeräumt. Für Integration Tests wird eine separate Test-Datenbank verwendet.

## Continuous Integration

Alle Tests werden automatisch in GitHub Actions ausgeführt:
- PR: Unit Tests + Coverage + Linting + Security Scans
- Main: Integration Tests + Contract Tests + Migration Tests
- Staging: Smoke Tests + E2E Tests + DAST
- Nightly: Performance Tests
- Weekly: Resilience Tests
