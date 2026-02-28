# Test Coverage Analyse & Konsolidierung

## Aktuelle Testabdeckung: ~20.16%

**Stand:** Alle Tests laufen erfolgreich (270 Tests, 28 Test Suites)

---

## Bestehende Testsuites (28 Dateien)

### ✅ Vollständig getestet (>85% Coverage)

#### Hooks (6/6 getestet)
- ✅ `useDebounce` - 100% Coverage
- ✅ `useApi` - 91.66% Coverage  
- ✅ `useRegistrationStatus` - Vollständig getestet
- ✅ `useDemoData` - Vollständig getestet
- ✅ `useKeyboardShortcuts` - Basis-Tests vorhanden
- ✅ `useStripeBalance` - Vollständig getestet

#### Lib-Funktionen (10/15 getestet)
- ✅ `utils.ts` (cn function) - 100% Coverage
- ✅ `auth-check.ts` - 100% Coverage
- ✅ `auth-url.ts` - 100% Coverage
- ✅ `registration.ts` - Vollständig getestet
- ✅ `waitlist.ts` - Vollständig getestet
- ✅ `navigation.ts` - Vollständig getestet
- ✅ `route-protection.ts` - Vollständig getestet
- ✅ `tenant.ts` - Vollständig getestet
- ✅ `health.ts` - Vollständig getestet
- ✅ `api.ts` - 30+ Tests, gute Abdeckung

#### Contexts (3/3 getestet)
- ✅ `AuthProvider` - 79.06% Coverage (11 Tests)
- ✅ `OnboardingContext` - Vorhanden
- ✅ `TenantContext` - 18 Tests, vollständig

#### Components (6/20+ getestet)
- ✅ `ErrorBoundary` - Vollständig getestet
- ✅ `LoadingOverlay` - Vollständig getestet
- ✅ `StripeValuePropositionDialog` - Vollständig getestet
- ✅ `PaymentsMojoLogo` - Basis-Tests
- ✅ `BusinessGuard` - Vollständig getestet
- ✅ `SetupGuard` - Vollständig getestet

#### App Pages (3/30+ getestet)
- ✅ `api-routes.test.tsx` - API-Endpoint-Tests
- ✅ `dashboard-tour.test.tsx` - Tour-Funktionalität
- ✅ `channels-page.test.tsx` - 56.74% Coverage (ausführlich)

---

## ❌ Fehlende Tests (für >85% Coverage)

### Kritisch (0% Coverage, aber wichtig)

#### Lib-Funktionen
- ❌ `api.ts` - Teilweise getestet, aber viele Edge Cases fehlen
- ❌ `auth-client-wrapper.ts` - 5.88% Coverage (418 Zeilen ungetestet)
- ❌ `auth.ts` - 0% Coverage
- ❌ `mock-auth.ts` - 0% Coverage (Dev-Tool, niedrige Priorität)
- ❌ `mock-backend.ts` - 0% Coverage (Dev-Tool, niedrige Priorität)
- ❌ `service-worker.ts` - 0% Coverage
- ❌ `roadmap.ts` - Nur Export getestet

#### Hooks
- ❌ Alle Hooks sind getestet ✅

#### Components (0% Coverage)
- ❌ `layout/` - DashboardLayout, Header, Sidebar, Footer, UserMenu, SmoothLink
- ❌ `landing/` - Alle Landing-Komponenten
- ❌ `charts/` - Alle Chart-Komponenten
- ❌ `ui/` - form.tsx, demo-mode-banner.tsx
- ❌ `waitlist/` - WaitlistModal
- ❌ `entitlements/` - Index-Datei

#### App Pages (0% Coverage)
- ❌ Alle Dashboard-Seiten (dashboard, orders, payments, invoices, customers, etc.)
- ❌ Landing-Page
- ❌ Auth-Pages

---

## 🔄 Duplikate & Konsolidierung

### Potenzielle Duplikate

1. **API-Tests:**
   - `src/lib/__tests__/api.test.ts` - Testet API-Client-Funktionalität
   - `src/app/(dashboard)/__tests__/api-routes.test.tsx` - Testet API-Endpoints
   - ✅ **Status:** Keine Duplikate - verschiedene Ebenen (Client vs. Routes)

2. **Auth-Tests:**
   - `src/contexts/__tests__/AuthProvider.test.tsx` - Testet AuthProvider
   - `src/lib/__tests__/auth-check.test.ts` - Testet auth-check Utilities
   - ✅ **Status:** Keine Duplikate - verschiedene Ebenen

### Empfehlungen

1. ✅ **Tests sind gut organisiert** - keine echten Duplikate gefunden
2. ✅ **Struktur ist konsistent** - `__tests__` Ordner in jedem Modul
3. ⚠️ **Einige Tests könnten erweitert werden:**
   - `api.test.ts` - Mehr Edge Cases (Circuit Breaker, Retries, etc.)
   - `useKeyboardShortcuts` - Event-Handler-Tests vereinfacht (könnte erweitert werden)

---

## 📊 Coverage nach Kategorie

### Aktuelle Abdeckung:
- **Statements:** 20.16%
- **Branches:** 16.94%
- **Functions:** 17.91%
- **Lines:** 20.34%

### Nach Bereich:
- **Hooks:** ~12.7% (aber alle wichtigen Hooks getestet)
- **Lib:** ~5.41% (viele kleine Utils getestet, große Dateien fehlen)
- **Components:** ~0% (nur 6 von 20+ getestet)
- **Contexts:** ~42.74% (alle 3 getestet)
- **App:** ~0% (nur 3 von 30+ Seiten getestet)

---

## 🎯 Prioritäten für >85% Coverage

### Phase 1: Kritische Infrastruktur (Ziel: 40%)
1. ✅ **Fertig:** Hooks (alle wichtigen getestet)
2. ✅ **Fertig:** Contexts (alle getestet)
3. ⚠️ **Teilweise:** Lib-Funktionen (kleine Utils ✅, große Dateien ❌)
   - `auth-client-wrapper.ts` - Sehr wichtig, 418 Zeilen
   - `api.ts` - Teilweise getestet, könnte erweitert werden

### Phase 2: Wichtige Komponenten (Ziel: 60%)
4. ❌ **Layout-Komponenten** - DashboardLayout, Header, Sidebar
5. ❌ **Guard-Komponenten** - ✅ BusinessGuard, ✅ SetupGuard (fertig)
6. ❌ **UI-Komponenten** - form.tsx, demo-mode-banner.tsx

### Phase 3: App-Pages (Ziel: 85%)
7. ❌ **Dashboard-Seiten** - dashboard, orders, payments, invoices
8. ❌ **Settings-Seiten** - channels (✅ 56%), payment-providers, api-keys
9. ❌ **Landing-Page**

---

## 📝 Test-Organisation

### Aktuelle Struktur (✅ Gut):
```
src/
├── components/__tests__/     # Component-Tests
├── contexts/__tests__/        # Context-Tests
├── hooks/__tests__/           # Hook-Tests
├── lib/__tests__/             # Lib-Funktions-Tests
└── app/(dashboard)/__tests__/ # Page-Tests (nur wenige)
```

### Empfehlung:
- ✅ Struktur beibehalten
- ✅ Tests nahe am Code (co-located)
- ⚠️ Mehr Page-Tests in `app/**/__tests__/` erstellen

---

## 🔧 Nächste Schritte

1. **Konsolidierung:** ✅ Keine Duplikate gefunden - Tests sind gut organisiert
2. **Erweiterung:** Fokus auf große, ungetestete Dateien:
   - `auth-client-wrapper.ts` (418 Zeilen, 5.88% Coverage)
   - Layout-Komponenten
   - Wichtige Dashboard-Seiten
3. **Sortierung:** ✅ Tests sind bereits gut sortiert nach Modulen

---

## 📈 Geschätzte Coverage nach Prioritäten

Wenn wir die kritischen Bereiche testen:
- **Phase 1 (Infrastruktur):** ~40% Coverage
- **Phase 2 (Komponenten):** ~60% Coverage  
- **Phase 3 (Pages):** ~85%+ Coverage

**Aktuell:** 20.16% → **Ziel:** 85%+

**Geschätzte Tests noch nötig:** ~150-200 weitere Tests
