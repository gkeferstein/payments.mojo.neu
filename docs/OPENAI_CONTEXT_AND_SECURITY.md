# OpenAI Integration - Kontext & Sicherheit

## 📋 Übersicht

Dieses Dokument beschreibt, welchen Kontext die OpenAI-KI erhält und welche Sicherheitsmaßnahmen implementiert sind.

## 🔍 Was die KI sieht

### 1. **Codebase Context** (Statische Dokumentation)
Die KI erhält vordefinierte Kontext-Snippets basierend auf Keywords in der Frage:

- ✅ **Stripe Integration**: Endpunkte, Onboarding-Status, häufige Probleme
- ✅ **Rechnungssystem**: Automatische Erstellung, PDF-Generierung, GoBD-Konformität
- ✅ **WooCommerce**: Verbindung, Synchronisation, API-Schlüssel
- ✅ **Zahlungen**: Zahlungsmethoden, Status, Rückerstattungen
- ✅ **Auszahlungen**: Rhythmus, Gebühren, Endpunkte
- ✅ **Team & Rollen**: Berechtigungen, Einladungsprozess
- ✅ **Gebührenmodell**: All-inclusive Struktur
- ✅ **Steuerplaner**: Funktionen, Konfiguration

**Quelle**: `src/api/v1/help/services/codebase-context.service.ts`

### 2. **API Dokumentation** (Statische Endpunkt-Liste)
Die KI erhält eine Liste relevanter API-Endpunkte:

- ✅ Öffentliche Endpunkte (z.B. `/api/v1/invoices`, `/api/v1/payments`)
- ✅ Endpunkt-Beschreibungen
- ✅ Keine Authentifizierungs-Details

**Quelle**: `src/api/v1/help/services/codebase-context.service.ts` → `API_ENDPOINTS`

### 3. **User Context** (Tenant-spezifische Daten)
Die KI erhält aggregierte, anonymisierte Informationen über den aktuellen Tenant:

#### ✅ **Wird gesendet:**
- Organisation-Name (z.B. "Meine Praxis GmbH")
- Stripe-Verbindungsstatus (Ja/Nein)
- Stripe Onboarding-Status (charges_enabled, payouts_enabled, details_submitted)
- Anzahl verbundener Shops
- Anzahl erstellter Rechnungen (nur Anzahl, keine Details)
- Anzahl verarbeiteter Zahlungen (nur Anzahl, keine Details)
- Datum der letzten Aktivität (nur Datum, keine Uhrzeit)

#### ❌ **Wird NICHT gesendet:**
- Tenant-ID (wird nicht an OpenAI gesendet, nur intern verwendet)
- Stripe Account IDs
- API-Schlüssel oder Secrets
- Passwörter oder Tokens
- Persönliche Daten von Kunden
- Rechnungsdetails (Beträge, Produkte, etc.)
- Zahlungsdetails (Beträge, Kreditkartendaten, etc.)
- E-Mail-Adressen
- Bankverbindungen
- IP-Adressen
- Session-Tokens

**Quelle**: `src/api/v1/help/services/user-context.service.ts`

### 4. **Troubleshooting Context** (Fehlerbehebung)
Die KI erhält generische Troubleshooting-Informationen basierend auf der Frage:

- ✅ 404-Fehler: Allgemeine Hinweise
- ✅ 502 Bad Gateway: Backend-Probleme
- ✅ 401 Unauthorized: Authentifizierungsprobleme
- ✅ Synchronisierungsprobleme: WooCommerce-spezifisch

**Quelle**: `src/api/v1/help/services/codebase-context.service.ts` → `getTroubleshootingContext()`

## 🔒 Sicherheitsmaßnahmen

### 1. **Authentifizierung**
- ✅ Alle Help-Endpunkte erfordern Authentifizierung (`authenticate` Middleware)
- ✅ Nur authentifizierte Benutzer können AI-Anfragen stellen
- ✅ Tenant-Isolation: Jeder Benutzer sieht nur seinen eigenen Kontext

### 2. **Rate Limiting**
- ✅ Standard Rate Limiting für alle Help-Endpunkte
- ✅ Verhindert Missbrauch und Kostenexplosion
- ✅ Konfiguriert in: `src/api/middleware/rate-limit.middleware.ts`

### 3. **Input Validation**
- ✅ Fragen müssen Strings sein
- ✅ Maximale Länge: 1000 Zeichen
- ✅ Keine Code-Injection möglich (nur Text)

### 4. **Datenminimierung**
- ✅ Nur aggregierte Statistiken werden gesendet (Anzahlen, nicht Details)
- ✅ Keine persönlichen Daten (PII)
- ✅ Keine finanziellen Details
- ✅ Keine Secrets oder Credentials

### 5. **Error Handling**
- ✅ Fehler werden geloggt, aber keine sensiblen Daten
- ✅ Generische Fehlermeldungen für Benutzer
- ✅ Keine Stack-Traces in Responses

### 6. **OpenAI API Security**
- ✅ API-Key wird nur im Backend verwendet (nie im Frontend)
- ✅ API-Key wird nicht in Logs ausgegeben
- ✅ Lazy Initialization: Client wird erst bei Bedarf erstellt

## ⚠️ Was die KI NICHT kann

### ❌ **Kein Zugriff auf:**
- Datenbank direkt (nur über kontrollierte Services)
- Andere Tenants (nur eigener Tenant)
- Sensible Konfigurationen
- API-Schlüssel oder Secrets
- Code-Repository (nur vordefinierte Dokumentation)
- Echtzeit-Daten (nur aggregierte Statistiken)

### ❌ **Keine Aktionen:**
- Kann keine Daten ändern
- Kann keine API-Calls ausführen
- Kann keine Dateien lesen/schreiben
- Kann keine Befehle ausführen

## 📊 Datenfluss

```
Benutzer-Frage
    ↓
[Authentifizierung] → Tenant-ID extrahiert
    ↓
[User Context Service] → Aggregierte Daten (nur Statistiken)
    ↓
[Codebase Context] → Statische Dokumentation
    ↓
[API Docs] → Endpunkt-Liste
    ↓
[System Prompt] → Zusammenfassung für OpenAI
    ↓
[OpenAI API] → Antwort generiert
    ↓
[Response] → Antwort + Suggested Actions
```

## 🔐 Best Practices

### ✅ **Was gut ist:**
1. **Minimale Daten**: Nur notwendige Informationen werden gesendet
2. **Aggregation**: Keine Details, nur Statistiken
3. **Statischer Kontext**: Vordefinierte Dokumentation, kein Live-Code
4. **Tenant-Isolation**: Jeder sieht nur seine eigenen Daten

### ⚠️ **Was verbessert werden könnte:**

1. **PII-Filter**: Explizite Filterung von persönlichen Daten in Fragen
   ```typescript
   // TODO: Filter PII from user questions before sending to OpenAI
   const sanitizedQuestion = filterPII(question);
   ```

2. **Audit Logging**: Loggen aller AI-Anfragen für Compliance
   ```typescript
   // TODO: Log all AI requests for audit purposes
   auditLog.log('ai_help_request', { tenantId, question, tokensUsed });
   ```

3. **Token-Limits**: Striktere Limits für Kontext-Größe
   ```typescript
   // Aktuell: max_tokens: 1500
   // Könnte reduziert werden für Kostenoptimierung
   ```

4. **Content Filtering**: OpenAI Content Policy Filter aktivieren
   ```typescript
   // TODO: Enable OpenAI content filtering
   const completion = await openai.chat.completions.create({
     // ... existing options
     // content_filter: true, // Wenn verfügbar
   });
   ```

5. **Data Retention**: OpenAI Data Usage Policy konfigurieren
   ```typescript
   // OpenAI erlaubt es, dass Daten NICHT für Training verwendet werden
   // TODO: Explizit in API-Call angeben (wenn verfügbar)
   ```

## 📝 Beispiel: Was wird gesendet

### Beispiel-Frage:
```
"Warum wurde keine Rechnung erstellt?"
```

### Was an OpenAI gesendet wird:

```markdown
Du bist ein hilfreicher Assistent für payments.mojo...

DEIN KONTEXT:
# Rechnungssystem
payments.mojo erstellt automatisch GoBD-konforme Rechnungen.
...

## Relevante API-Endpunkte:
- GET /api/v1/invoices - Liste aller Rechnungen
...

## Benutzer-Kontext:
- Organisation: Meine Praxis GmbH
- Stripe verbunden: Ja
- Shop(s) verbunden: Ja (1)
- Rechnungen erstellt: 42
- Zahlungen verarbeitet: 38
- Letzte Aktivität: 15.01.2024

DEINE AUFGABE:
...
```

### Was NICHT gesendet wird:
- ❌ Tenant-ID: `org_abc123`
- ❌ Rechnungsdetails: "Rechnung #2024-001 über 1.234,56€"
- ❌ Zahlungsdetails: "Zahlung von Kreditkarte ****1234"
- ❌ Kundenname: "Max Mustermann"
- ❌ E-Mail: "kunde@example.com"

## 🚨 Sicherheits-Checkliste

- [x] Authentifizierung erforderlich
- [x] Rate Limiting aktiv
- [x] Input Validation
- [x] Keine Secrets in Kontext
- [x] Keine PII in Kontext
- [x] Tenant-Isolation
- [x] Error Handling
- [x] PII-Filter in Fragen ✅ **IMPLEMENTIERT**
- [x] Audit Logging ✅ **IMPLEMENTIERT**
- [x] Data Retention Policy ✅ **IMPLEMENTIERT** (30 Tage)
- [x] Datenbankzugriff für aggregierte Daten ✅ **IMPLEMENTIERT**
- [x] API Calls für Bestellungen/Rechnungen ✅ **IMPLEMENTIERT** (nur lesend, PII gefiltert)
- [x] Help-Datenbank Zugriff ✅ **IMPLEMENTIERT**

## 🆕 Neue Features (Implementiert)

### 1. PII-Filter Service
- **Datei**: `src/api/v1/help/services/pii-filter.service.ts`
- **Funktion**: Filtert automatisch E-Mails, Telefonnummern, IBANs, Kreditkarten aus Fragen
- **Aktiv**: Automatisch bei jeder AI-Anfrage

### 2. Data Query Service
- **Datei**: `src/api/v1/help/services/data-query.service.ts`
- **Funktion**: Ermöglicht Fragen wie "Wieviel Umsatz im April?"
- **Limits**: Max 2 Jahre, nur aggregierte Daten, kein PII
- **Beispiele**:
  - "Wieviel Umsatz habe ich im April gemacht?"
  - "Wie war mein Umsatz letztes Jahr?"
  - "Zeige mir die Statistiken für diesen Monat"

### 3. API Action Service
- **Datei**: `src/api/v1/help/services/api-action.service.ts`
- **Funktion**: Ermöglicht Fragen zu spezifischen Bestellungen/Rechnungen
- **Sicherheit**: Nur lesend, PII gefiltert, Tenant-Isolation
- **Beispiele**:
  - "Was ist der Status von Bestellung #12345?"
  - "Zeige mir Rechnung #2024-001"
  - "Informationen zu Zahlung pay_abc123"

### 4. Help Knowledge Service
- **Datei**: `src/api/v1/help/services/help-knowledge.service.ts`
- **Funktion**: Durchsucht Help-Artikel und FAQs für besseren Kontext
- **Vorteil**: KI kann auf bestehende Dokumentation verweisen

### 5. Audit Log Service
- **Datei**: `src/api/v1/help/services/audit-log.service.ts`
- **Funktion**: Loggt alle AI-Anfragen für Compliance
- **Gespeichert**:
  - Originale und gefilterte Frage
  - Antwort-Vorschau (500 Zeichen)
  - Verwendete Tokens
  - Durchgeführte Datenabfragen
  - Erkannte PII
  - Confidence Level
- **Retention**: 30 Tage (automatische Bereinigung möglich)

### 6. Datenbank-Migration
- **Datei**: `src/infrastructure/database/migrations/056_create_help_audit_logs_table.ts`
- **Tabelle**: `help_audit_logs`
- **Ausführung**: `npm run migrate`

## 📚 Weitere Informationen

- **OpenAI Data Usage Policy**: https://openai.com/policies/api-data-usage-policies
- **OpenAI Security Best Practices**: https://platform.openai.com/docs/guides/safety-best-practices
- **Rate Limiting**: Siehe `src/api/middleware/rate-limit.middleware.ts`
- **Authentication**: Siehe `src/api/middleware/auth.middleware.ts`

## 🔧 Migration ausführen

Um die Audit-Logs-Tabelle zu erstellen:

```bash
npm run migrate
```

## 📊 Audit Logs abrufen

Audit Logs können über den `HelpAuditLogService` abgerufen werden:

```typescript
import { helpAuditLogService } from './services/audit-log.service';

// Logs für einen Tenant abrufen
const logs = await helpAuditLogService.getLogs(tenantId, 100);

// Alte Logs bereinigen (30 Tage Retention)
const deleted = await helpAuditLogService.cleanupOldLogs(30);
```

## 🎯 Beispiel-Fragen die jetzt funktionieren

### Datenabfragen:
- ✅ "Wieviel Umsatz habe ich im April gemacht?"
- ✅ "Wie war mein Umsatz letztes Jahr?"
- ✅ "Zeige mir die Statistiken für diesen Monat"
- ✅ "Wie viele Zahlungen hatte ich im letzten Monat?"

### Spezifische Objekte:
- ✅ "Was ist der Status von Bestellung #12345?"
- ✅ "Zeige mir Rechnung #2024-001"
- ✅ "Informationen zu Zahlung pay_abc123"

### Allgemeine Fragen:
- ✅ "Wie verbinde ich Stripe?"
- ✅ "Warum wurde keine Rechnung erstellt?"
- ✅ "Wie funktioniert die WooCommerce-Integration?"

