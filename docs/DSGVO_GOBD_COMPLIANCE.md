# DSGVO & GoBD Konformität - payments.mojo

## 📋 Übersicht

Dieses Dokument listet alle Anforderungen für DSGVO (Datenschutz-Grundverordnung) und GoBD (Grundsätze zur ordnungsmäßigen Führung und Aufbewahrung von Büchern, Aufzeichnungen und Unterlagen in elektronischer Form sowie zum Datenzugriff) Konformität auf und zeigt den aktuellen Implementierungsstand.

**Status**: 🔄 In Arbeit  
**Letzte Aktualisierung**: 2024-12-30

---

## ✅ Bereits implementiert

### Audit & Nachvollziehbarkeit
- ✅ **Audit-Log System** (`audit_log` Tabelle)
  - Tracking aller kritischen Änderungen
  - Entity-basierte Nachverfolgung
  - Request-ID Tracking
  - Änderungshistorie für Orders, Payments, Invoices

### Backup & Datensicherheit
- ✅ **Automatische Backups** (`scripts/backup-database.sh`)
  - Tägliche Backups
  - Verschlüsselung (GPG)
  - Komprimierung
  - Offsite-Backups (S3)
  - Retention-Policy

### Invoice Management
- ✅ **Invoice Immutability** (Migration 017)
  - Constraints für unveränderliche Rechnungen
  - Status-Historie
  - PDF-Generierung

### Sicherheit
- ✅ **API-Key Authentifizierung**
- ✅ **Rate Limiting**
- ✅ **HTTPS in Production**
- ✅ **Strukturiertes Logging**

---

## ❌ Fehlende DSGVO Features

> **WICHTIG**: Die DSGVO-Features (Recht auf Auskunft, Löschung, Datenübertragbarkeit) sind bereits in **accounts.mojo** implementiert. payments.mojo muss **Internal API Endpoints** bereitstellen, die von accounts.mojo aufgerufen werden.

**→ Siehe [DSGVO_INTEGRATION.md](./DSGVO_INTEGRATION.md) für detaillierte Integrations-Dokumentation**

### 1. Recht auf Auskunft (Art. 15 DSGVO)

**Anforderung**: Betroffene haben das Recht, Auskunft über ihre gespeicherten Daten zu erhalten.

**Status**: 🔄 Integration mit accounts.mojo geplant

**Lösung**: Internal API Endpoint für accounts.mojo
- `GET /api/internal/gdpr/export/:customerId`
- Export aller payments.mojo-Daten (Orders, Payments, Invoices)
- Wird von accounts.mojo aufgerufen und mit anderen Daten kombiniert

**Implementierung**: Siehe [DSGVO_INTEGRATION.md](./DSGVO_INTEGRATION.md#1-internal-api-endpoints-in-paymentsmojo)

---

### 2. Recht auf Löschung (Art. 17 DSGVO) - "Right to be Forgotten"

**Anforderung**: Betroffene haben das Recht, die Löschung ihrer personenbezogenen Daten zu verlangen.

**Status**: 🔄 Integration mit accounts.mojo geplant

**Lösung**: Internal API Endpoint für accounts.mojo
- `POST /api/internal/gdpr/anonymize/:customerId`
- Anonymisierung statt Löschung (für GoBD-konforme Aufbewahrung)
- Behält GoBD-relevante Daten (order_id, payment_id, invoice_id)

**Implementierung**: Siehe [DSGVO_INTEGRATION.md](./DSGVO_INTEGRATION.md#post-apiiinternalgdpranonymizecustomerid)

---

### 3. Recht auf Datenübertragbarkeit (Art. 20 DSGVO)

**Anforderung**: Betroffene haben das Recht, ihre Daten in einem strukturierten, gängigen und maschinenlesbaren Format zu erhalten.

**Status**: 🔄 Integration mit accounts.mojo geplant

**Lösung**: Internal API Endpoint für accounts.mojo
- `GET /api/internal/gdpr/data-portability/:customerId?format=json|csv|xml`
- Export in JSON, CSV, XML Format
- Wird von accounts.mojo aufgerufen und kombiniert

**Implementierung**: Siehe [DSGVO_INTEGRATION.md](./DSGVO_INTEGRATION.md#get-apiiinternalgdprdata-portabilitycustomeridformatjson)

---

### 4. Einwilligungsverwaltung (Art. 6, 7 DSGVO)

**Anforderung**: Einwilligungen müssen dokumentiert und nachweisbar sein.

**Status**: ✅ Implementiert in kontakte.mojo (SSOT)

**Lösung**: Consents werden zentral in **kontakte.mojo** verwaltet (Single Source of Truth)
- accounts.mojo liest Consents aus kontakte.mojo
- payments.mojo muss keine eigenen Consents verwalten
- **Keine Implementierung in payments.mojo erforderlich**

---

### 5. Automatische Löschung nach Aufbewahrungsfristen

**Anforderung**: Daten müssen automatisch gelöscht werden, wenn keine gesetzliche Aufbewahrungspflicht mehr besteht.

**Status**: 🔄 Integration mit accounts.mojo geplant

**Lösung**: Background-Job in accounts.mojo ruft payments.mojo Anonymisierung auf
- accounts.mojo verwaltet Data-Retention-Policies
- payments.mojo stellt Anonymisierungs-Endpoint bereit
- Automatische Anonymisierung nach konfigurierbaren Fristen

**Implementierung**: Siehe [DSGVO_INTEGRATION.md](./DSGVO_INTEGRATION.md#phase-3-automatisierung)

---

### 6. Datenschutzerklärung & Privacy Policy

**Anforderung**: Transparente Information über Datenverarbeitung.

**Status**: ✅ Implementiert in accounts.mojo

**Lösung**: Privacy Policy wird in accounts.mojo verwaltet
- payments.mojo muss keine eigene Privacy Policy bereitstellen
- **Keine Implementierung in payments.mojo erforderlich**

---

## ❌ Fehlende GoBD Features

### 1. Archivierungssystem für Rechnungen

**Anforderung**: Rechnungen müssen 10 Jahre lang unveränderlich archiviert werden.

**Status**: ❌ Nicht implementiert

**Benötigt**:
- Archiv-Tabelle: `invoice_archive`
- Automatische Archivierung nach Finalisierung
- Schreibgeschützte Archiv-Daten
- Export-Funktion für Steuerprüfung

**Datenbank-Migration**:
```sql
CREATE TABLE invoice_archive (
  id UUID PRIMARY KEY,
  original_invoice_id UUID REFERENCES invoices(id),
  archived_at TIMESTAMP NOT NULL,
  archive_reason VARCHAR(100),
  invoice_data JSONB NOT NULL, -- Vollständiger Snapshot
  pdf_data BYTEA, -- PDF als Binary
  checksum VARCHAR(64), -- SHA-256 Checksumme
  created_at TIMESTAMP NOT NULL
);

CREATE INDEX idx_invoice_archive_original_id ON invoice_archive(original_invoice_id);
CREATE INDEX idx_invoice_archive_archived_at ON invoice_archive(archived_at);
```

**Implementierung**:
```typescript
// src/domains/invoice/services/invoice-archive.service.ts
// Automatische Archivierung nach invoice.finalize()
// Prüfung der Unveränderlichkeit (Checksum)
```

---

### 2. Unveränderlichkeit von Rechnungen sicherstellen

**Anforderung**: Finalisierte Rechnungen dürfen nicht mehr geändert werden.

**Status**: ⚠️ Teilweise implementiert (Migration 017)

**Benötigt**:
- Datenbank-Constraints für Schreibschutz
- Application-Level Validierung
- Nur Credit Notes erlaubt (keine Änderungen)

**Prüfung erforderlich**:
- Migration 017 prüfen ob Constraints ausreichend sind
- Application-Level Checks in `invoice.service.ts`

---

### 3. Vollständige Prüfbarkeit - Export für Steuerprüfung

**Anforderung**: Alle Transaktionen müssen für Steuerprüfung exportierbar sein.

**Status**: ⚠️ Teilweise implementiert (CSV Export vorhanden)

**Benötigt**:
- Erweiterter Export mit allen relevanten Daten
- Format: CSV, XML (für DATEV), PDF
- Zeitraum-basierter Export
- Vollständige Transaktionshistorie

**Implementierung**:
```typescript
// src/api/v1/invoices/invoices.controller.ts
GET /api/v1/invoices/export/tax-audit?from=2024-01-01&to=2024-12-31&format=csv|xml|pdf
// Exportiert: Invoices, Payments, Orders, Customers
```

---

### 4. Aufbewahrungsfristen-Management

**Anforderung**: Systematische Verwaltung von Aufbewahrungsfristen (10 Jahre für Rechnungen).

**Status**: ❌ Nicht implementiert

**Benötigt**:
- Tabelle: `retention_policies`
- Automatische Prüfung auf abgelaufene Fristen
- Warnung vor Löschung (z.B. 30 Tage vorher)
- Archivierung statt Löschung

**Datenbank-Migration**:
```sql
CREATE TABLE retention_policies (
  id UUID PRIMARY KEY,
  entity_type VARCHAR(50) NOT NULL, -- 'invoice', 'order', 'payment'
  retention_years INTEGER NOT NULL DEFAULT 10,
  auto_archive BOOLEAN DEFAULT true,
  auto_delete BOOLEAN DEFAULT false,
  warning_days_before_deletion INTEGER DEFAULT 30,
  created_at TIMESTAMP NOT NULL,
  updated_at TIMESTAMP NOT NULL
);
```

---

### 5. Vollständigkeit & Ordnung sicherstellen

**Anforderung**: Alle Belege müssen vollständig und geordnet sein.

**Status**: ⚠️ Teilweise implementiert

**Benötigt**:
- Validierung der Vollständigkeit bei Invoice-Erstellung
- Fortlaufende Rechnungsnummern (bereits vorhanden)
- Prüfung auf fehlende Belege
- Report für unvollständige Datensätze

**Implementierung**:
```typescript
// src/domains/invoice/services/invoice-completeness.service.ts
// Prüft: Alle Orders haben Invoices, alle Invoices haben PDFs, etc.
```

---

## 🔧 Implementierungsplan

### Phase 1: DSGVO Integration mit accounts.mojo (Priorität: Hoch)
1. ✅ Customer-Clerk Mapping Tabelle erstellen
2. ✅ Anonymisierungs-Felder zu customers Tabelle hinzufügen
3. ✅ Internal API Endpoint: `/api/internal/gdpr/export/:customerId`
4. ✅ Internal API Endpoint: `/api/internal/gdpr/anonymize/:customerId`
5. ✅ Internal API Endpoint: `/api/internal/gdpr/data-portability/:customerId`
6. ✅ Service-Auth Middleware konfigurieren

### Phase 2: GoBD Archivierung (Priorität: Hoch)
1. ✅ Invoice-Archiv-Tabelle
2. ✅ Automatische Archivierung
3. ✅ Unveränderlichkeits-Prüfung

### Phase 3: Automatisierung (Priorität: Mittel)
1. ✅ Background-Jobs in accounts.mojo (für Data-Export/Deletion)
2. ✅ Email-Benachrichtigungen (in accounts.mojo)
3. ✅ Audit-Logging für alle DSGVO-Aktionen

### Phase 4: Dokumentation & Compliance (Priorität: Mittel)
1. ✅ Compliance-Reports
2. ✅ Audit-Reports für DSGVO/GoBD
3. ✅ End-to-End Tests für DSGVO-Integration

---

## 📊 Compliance-Checkliste

### DSGVO Checkliste
- [ ] Recht auf Auskunft - Internal API Endpoint für accounts.mojo
- [ ] Recht auf Berichtigung - Über accounts.mojo (Customer-Daten)
- [ ] Recht auf Löschung - Anonymisierung-Endpoint für accounts.mojo
- [ ] Recht auf Einschränkung der Verarbeitung - Über accounts.mojo
- [ ] Recht auf Datenübertragbarkeit - Export-Endpoint für accounts.mojo
- [ ] Widerspruchsrecht dokumentiert - In accounts.mojo
- [ ] Einwilligungsverwaltung - ✅ In kontakte.mojo (SSOT)
- [ ] Datenschutzerklärung - ✅ In accounts.mojo
- [ ] Automatische Löschung nach Fristen - Integration mit accounts.mojo
- [ ] Datenschutz-Folgenabschätzung durchgeführt

### GoBD Checkliste
- [ ] Unveränderlichkeit von Rechnungen sichergestellt
- [ ] Archivierungssystem implementiert
- [ ] 10-Jahres-Aufbewahrung konfiguriert
- [ ] Export für Steuerprüfung verfügbar
- [ ] Vollständigkeit sichergestellt
- [ ] Ordnung sichergestellt (fortlaufende Nummern)
- [ ] Nachvollziehbarkeit (Audit-Log) vorhanden
- [ ] Prüfbarkeit gewährleistet

---

## 🔗 Referenzen

### Externe Dokumentation
- [DSGVO Text](https://eur-lex.europa.eu/legal-content/DE/TXT/?uri=CELEX:32016R0679)
- [GoBD Anforderungen](https://www.bzst.de/DE/Privatpersonen/Steuererklaerung/GoBD/gobd_node.html)
- [BDSG (Bundesdatenschutzgesetz)](https://www.gesetze-im-internet.de/bdsg_2018/)

### Interne Dokumentation
- [DSGVO Integration mit accounts.mojo](./DSGVO_INTEGRATION.md) - Detaillierte Integrations-Dokumentation
- [accounts.mojo DSGVO Implementation](../../accounts.mojo/apps/api/src/routes/data.ts)
- [MOJO Ökosystem Architektur](../../MOJO_ECOSYSTEM.md)

---

## 📝 Notizen

- **Widerspruch**: GoBD erfordert 10 Jahre Aufbewahrung, DSGVO erlaubt Löschung nach Zweckerfüllung
  - **Lösung**: Anonymisierung statt Löschung für GoBD-relevante Daten
  - Rechnungen: 10 Jahre vollständig, danach anonymisiert
  - Customer-Daten: Nach Zweckerfüllung anonymisieren (außer bei GoBD-Pflicht)

- **Rechnungen**: Müssen unveränderlich sein nach Finalisierung
  - Nur Credit Notes erlaubt
  - Keine Änderungen an finalisierten Rechnungen

- **Audit-Log**: Bereits vorhanden, aber erweitern um:
  - DSGVO-Anfragen (Auskunft, Löschung)
  - Archivierungs-Events
  - Retention-Policy-Änderungen

