# E2E Tests - MOJO Payments Frontend

## Übersicht

Diese Tests decken die wichtigsten User Flows ab:

| Test-Datei | Beschreibung |
|------------|--------------|
| `dashboard.spec.ts` | Grundlegende Seitentests, Navigation, Responsiveness |
| `authenticated-flow.spec.ts` | Authentifizierte User Journeys |
| `visual-regression.spec.ts` | Screenshot-basierte UI-Konsistenz-Tests |

## Ausführung

```bash
# Alle E2E Tests ausführen
npm run test:e2e

# Mit UI (interaktiv)
npm run test:e2e:ui

# Mit sichtbarem Browser
npm run test:e2e:headed

# Debug-Modus
npm run test:e2e:debug

# Nur visuelle Tests
npx playwright test visual-regression.spec.ts

# Snapshots aktualisieren
npx playwright test visual-regression.spec.ts --update-snapshots
```

## Visuelle Regression Tests

Die visuellen Tests erstellen Screenshots und vergleichen sie mit Baseline-Screenshots.

### Snapshots aktualisieren

Wenn sich das Design geändert hat:

```bash
npx playwright test visual-regression.spec.ts --update-snapshots
```

### Konfiguration

- **Toleranz**: 5% Pixelabweichung erlaubt
- **Snapshots**: `tests/e2e/__snapshots__/`
- **Viewports**: Desktop (1920x1080), Laptop (1366x768), Tablet (768x1024), Mobile (375x667)

## Mock-Daten

Die Tests verwenden API-Mocks, um konsistente und reproduzierbare Ergebnisse zu gewährleisten.
Die Mocks werden in den `beforeEach`-Hooks der Test-Dateien definiert.

## Best Practices

1. **Stabile Selektoren verwenden**: `data-testid` oder `role`-basierte Selektoren
2. **Auf Netzwerk warten**: `waitForLoadState('networkidle')`
3. **Animationen abwarten**: `waitForTimeout(500)` nach Ladezuständen
4. **Konsistente Mock-Daten**: Gleiche Daten für visuelle Tests verwenden
