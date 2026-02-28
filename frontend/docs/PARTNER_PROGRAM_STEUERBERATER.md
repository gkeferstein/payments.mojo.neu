# Partner-Programm für Steuerberater

**Status:** 🚧 In Planung  
**Priorität:** 🔥 Hoch  
**Zielgruppe:** Steuerberater, Steuerberatungsgesellschaften, Wirtschaftsprüfer  
**Launch-Ziel:** Q2 2025

---

## 🎯 Vision

Steuerberater sind unsere wichtigsten Distributoren. Sie empfehlen payments.mojo an ihre Mandanten und profitieren dabei von:
- **Weniger Arbeit**: Automatisierte, fehlerfreie Daten
- **Mehr Geld**: Revenue-Share von 10-20%
- **Mehr Zeit**: DATEV-Export mit einem Klick

---

## 📋 Feature-Übersicht

### 1. Partner-Portal
**Ziel:** Zentrale Verwaltung aller Mandanten und Daten

- **Multi-Mandanten-Dashboard**: Alle Mandanten auf einen Blick
- **Mandanten-Detailansicht**: Vollständige Datenübersicht pro Mandant
- **DATEV-Export**: Direkter Export für jeden Mandanten (1-Klick)
- **Bulk-Export**: Mehrere Mandanten gleichzeitig exportieren
- **Daten-Zugriff**: Payments, Rechnungen, Steuerplaner-Daten

**Route:** `/partners` (Dashboard-Bereich)

---

### 1.1. Einfache Datenfreigabe & Automatische Zustellung
**Ziel:** Super einfache Datenübertragung ohne manuelle Arbeit

#### Für Mandanten:
- **Einfacher Toggle**: Mandanten können Datenfreigabe für ihren Steuerberater einfach **an/aus** schalten
- **Einstellung im Dashboard**: Ein Klick in den Settings → "Daten für Steuerberater freigeben"
- **Volle Kontrolle**: Mandant entscheidet selbst, wann Daten freigegeben werden
- **DSGVO-konform**: Nur bei aktivierter Freigabe hat der Steuerberater Zugriff

#### Für Steuerberater:
- **Automatische Benachrichtigung**: Steuerberater sieht sofort, wenn ein Mandant die Datenfreigabe aktiviert
- **Automatische monatliche Zustellung**: 
  - **Jeden Monat automatisch** erhält der Steuerberater:
    - **Vollständiger Report** mit allen Rechnungen des Monats
    - **DATEV-File** (fertig für Import)
    - Per E-Mail oder direkt im Partner-Portal verfügbar
- **Keine manuelle Arbeit**: Alles läuft automatisch im Hintergrund
- **Revisionssicher**: Alle Zustellungen werden geloggt (GoBD-konform)

#### Technische Umsetzung:
- **Toggle-Status** wird in `partner_clients.data_sharing_enabled` gespeichert
- **Automatischer Cron-Job**: Läuft monatlich (z.B. am 1. des Monats)
- **Zustellung**: E-Mail mit Anhängen (Report PDF + DATEV XML) + Push-Notification im Partner-Portal
- **Historie**: Alle Zustellungen werden in `partner_data_deliveries` gespeichert

**Route:** Mandanten-Settings → "Steuerberater-Zugriff" (Toggle)

---

### 2. Revenue-Share-System
**Ziel:** Passives Einkommen für Steuerberater

#### Tier-System (3 Stufen):
- **Bronze** (1-5 Mandanten): 10% Revenue-Share
- **Silver** (6-20 Mandanten): 15% Revenue-Share
- **Gold** (21+ Mandanten): 20% Revenue-Share + White-Label

#### Berechnung:
- Pro Transaktion: Partner erhält `(3.9% + 0.50€) × Revenue-Share-Prozent`
- Monatliche Abrechnung: Automatisch berechnet
- Auszahlung: Via Stripe Connect (automatisch oder manuell)

#### Beispielrechnung:
```
Kanzlei mit 30 Mandanten (Gold-Tier, 20% Revenue-Share)

Durchschnittlicher Mandant:
- 50 Transaktionen/Monat
- Durchschnitt: 100€ pro Transaktion
- Monatlicher Umsatz: 5.000€

Pro Mandant:
- Platform-Fee: 5.000€ × 3.9% + (50 × 0.50€) = 195€ + 25€ = 220€
- Revenue-Share (20%): 220€ × 20% = 44€/Monat

Bei 30 Mandanten:
- Gesamt Revenue-Share: 30 × 44€ = 1.320€/Monat
- Jahresumsatz: 1.320€ × 12 = 15.840€/Jahr

Zusätzliches Einkommen ohne zusätzliche Arbeit!
```

**Route:** `/partners/revenue`

---

### 3. Stripe Connect Integration
**Ziel:** Automatische Auszahlungen

- **Onboarding**: Partner verbindet Stripe Connect Account
- **Automatische Auszahlung**: Monatlich oder manuell
- **Status-Tracking**: Pending → Processing → Paid
- **Transparenz**: Vollständige Auszahlungs-Historie

**Route:** `/partners/settings/stripe-connect`

---

### 4. 1-Click-Einladung & Automatisches Onboarding
**Ziel:** Minimale Hürde für Mandanten

- **Einladungsformular**: E-Mail + optional Name/Nachricht
- **Einladungs-Link**: Kann geteilt werden (QR-Code)
- **Bulk-Einladung**: CSV-Upload für mehrere Mandanten
- **Automatisches Onboarding**:
  - Tenant wird automatisch erstellt
  - Partner wird zugewiesen
  - Onboarding-Tour startet
  - Mandant ist sofort aktiv

**Route:** `/partners/invite`

---

### 5. White-Label (Gold-Tier)
**Ziel:** Professionelles Branding für Kanzleien

- **Eigene Subdomain**: `kanzlei.payments.mojo.de`
- **Custom Branding**:
  - Logo
  - Primärfarbe
  - Firmenname
- **Co-Branded Onboarding**: Mandanten sehen Kanzlei-Branding
- **Custom E-Mail-Templates**: E-Mails mit Kanzlei-Branding

**Route:** `/partners/settings/white-label`

---

### 6. Compliance & Auditing
**Ziel:** GoBD-konform, DSGVO-konform, revisionssicher

#### GoBD-Konformität:
- **Audit-Logging**: Jede Aktion wird geloggt
  - DATEV-Export
  - Datenzugriff
  - Einladungen
  - Auszahlungen
- **Revisionssichere Speicherung**: Unveränderliche Logs
- **Export-Historie**: Vollständige Nachverfolgbarkeit

#### DSGVO & DPA:
- **Datenschutz**: Partner hat nur Zugriff auf eingeladene Mandanten
- **Widerruf**: Mandant kann Partner-Zugriff widerrufen
- **Automatische Löschung**: Bei Mandanten-Kündigung
- **DPA-Verträge**: Zwischen Partner und Platform

#### Compliance-Reports:
- **Monatlich**: Aktivitäts-Übersicht
- **Quartalsweise**: GoBD-Nachweis
- **Jährlich**: Vollständiger Compliance-Report

**Route:** `/partners/compliance`

---

## 🗄️ Datenmodell

### Backend-Tabellen:

```typescript
// partners
- id (UUID)
- user_id (FK zu auth.mojo)
- organization_id (optional)
- tier: 'bronze' | 'silver' | 'gold'
- revenue_share_percent: number
- stripe_connect_account_id
- white_label_enabled: boolean
- white_label_domain
- white_label_branding (JSON)

// partner_clients (Many-to-Many)
- id
- partner_id
- tenant_id
- invited_at
- status: 'invited' | 'onboarding' | 'active' | 'inactive'
- data_sharing_enabled: boolean  // Toggle: Mandant hat Datenfreigabe aktiviert
- data_sharing_enabled_at?: Date  // Wann wurde Freigabe aktiviert
- last_data_delivery_at?: Date    // Letzte automatische Zustellung

// partner_revenue_shares
- id
- partner_id
- tenant_id
- period: 'YYYY-MM'
- total_revenue
- transaction_fees
- revenue_share_percent
- revenue_share_amount
- stripe_payout_id
- payout_status: 'pending' | 'processing' | 'paid' | 'failed'

// partner_audit_logs (GoBD)
- id
- partner_id
- action
- resource_type
- resource_id
- metadata (JSON)
- ip_address
- user_agent
- created_at

// partner_compliance_reports
- id
- partner_id
- report_type
- period_start
- period_end
- data (JSON)
- generated_at

// partner_data_deliveries (Automatische monatliche Zustellungen)
- id
- partner_id
- tenant_id
- delivery_type: 'monthly_report' | 'datev_export'
- period: 'YYYY-MM'  // Monat der Daten
- report_file_url?: string  // URL zum Report PDF
- datev_file_url?: string   // URL zum DATEV XML
- email_sent: boolean
- email_sent_at?: Date
- portal_notification_sent: boolean
- created_at: Date
```

---

## 🔌 API-Endpoints

### Partner Management
```
GET    /api/v1/partners/me
POST   /api/v1/partners/register
PUT    /api/v1/partners/me
GET    /api/v1/partners/me/tier
```

### Partner Clients
```
GET    /api/v1/partners/me/clients
GET    /api/v1/partners/me/clients/:id
POST   /api/v1/partners/me/clients/invite
GET    /api/v1/partners/me/clients/:id/data
GET    /api/v1/partners/me/clients/:id/export/datev
POST   /api/v1/partners/me/clients/bulk-export/datev
GET    /api/v1/partners/me/clients/:id/data-deliveries  // Historie der automatischen Zustellungen
```

### Mandanten-Datenfreigabe (Client-Side)
```
PUT    /api/v1/tenants/me/partner-data-sharing  // Toggle: Datenfreigabe an/aus
GET    /api/v1/tenants/me/partner-data-sharing    // Status der Datenfreigabe
GET    /api/v1/tenants/me/partner                 // Info über zugewiesenen Partner
```

### Revenue Share
```
GET    /api/v1/partners/me/revenue
GET    /api/v1/partners/me/revenue/history
GET    /api/v1/partners/me/revenue/pending
POST   /api/v1/partners/me/revenue/payout
GET    /api/v1/partners/me/revenue/stats
```

### Stripe Connect
```
POST   /api/v1/partners/me/stripe-connect/onboard
GET    /api/v1/partners/me/stripe-connect/status
POST   /api/v1/partners/me/stripe-connect/payout
```

### White Label
```
GET    /api/v1/partners/me/white-label
PUT    /api/v1/partners/me/white-label
```

### Compliance
```
GET    /api/v1/partners/me/audit-logs
GET    /api/v1/partners/me/compliance/reports
POST   /api/v1/partners/me/compliance/reports/generate
GET    /api/v1/partners/me/compliance/dpa
```

---

## 📅 Implementierungs-Plan

### Phase 1: MVP (Woche 1-2)
- [ ] Partner-Registrierung & Datenmodell
- [ ] Partner-Dashboard (Basis)
- [ ] Mandanten-Übersicht
- [ ] DATEV-Export für Mandanten
- [ ] Basis Revenue-Share-Berechnung
- [ ] Datenfreigabe-Toggle für Mandanten
- [ ] Automatische monatliche Zustellung (Cron-Job)
- [ ] E-Mail-Versand mit Report + DATEV-File

### Phase 2: Revenue & Stripe (Woche 3-4)
- [ ] Revenue-Share-Dashboard
- [ ] Stripe Connect Integration
- [ ] Automatische Auszahlungen
- [ ] Tier-System

### Phase 3: Onboarding & Compliance (Woche 5-6)
- [ ] 1-Click-Einladung
- [ ] Automatisches Onboarding
- [ ] Audit-Logging
- [ ] Compliance-Reports

### Phase 4: White-Label & Polish (Woche 7-8)
- [ ] White-Label (Gold-Tier)
- [ ] Bulk-Operations
- [ ] Erweiterte Analytics
- [ ] Testing & Bugfixes

---

## 🎯 Erfolgs-Metriken

### KPIs:
- Anzahl Partner
- Anzahl Partner-Mandanten
- Gesamt Revenue-Share (ausgezahlt)
- Durchschnittliche Mandanten pro Partner
- Conversion-Rate: Einladung → Aktiver Mandant
- Partner-Retention

### Ziele (6 Monate):
- 50 aktive Partner
- 500 Partner-Mandanten
- 50.000€ Revenue-Share ausgezahlt
- Durchschnitt: 10 Mandanten pro Partner

---

## 🔒 Compliance & Sicherheit

### GoBD:
- ✅ Revisionssichere Audit-Logs
- ✅ Unveränderliche Export-Historie
- ✅ Vollständige Nachverfolgbarkeit

### DSGVO:
- ✅ Minimaler Datenzugriff
- ✅ Tenant-Isolation
- ✅ Automatische Löschung
- ✅ DPA-Verträge

### Privacy-by-Design:
- ✅ Verschlüsselung in Transit & Rest
- ✅ Daten-Isolation
- ✅ Zugriffskontrolle

---

## 📝 Notizen

- Partner müssen sich als Steuerberater verifizieren (optional)
- White-Label nur für verifizierte Partner (Gold-Tier)
- Revenue-Share wird monatlich berechnet und ausgezahlt
- Automatische Tier-Upgrades bei Erreichen der Schwellenwerte
- Partner können Mandanten entfernen (mit Audit-Log)

### Datenfreigabe & Automatische Zustellung:
- **Super einfach**: Mandanten aktivieren Toggle → Steuerberater sieht es sofort
- **Automatisch**: Jeden Monat werden Report + DATEV-File automatisch zugestellt
- **Keine manuelle Arbeit**: Alles läuft im Hintergrund
- **DSGVO-konform**: Nur bei aktivierter Freigabe hat Steuerberater Zugriff
- **Revisionssicher**: Alle Zustellungen werden geloggt
- **Zustellungszeitpunkt**: Monatlich am 1. (oder konfigurierbar pro Partner)

---

**Zuletzt aktualisiert:** 2025-01-XX  
**Verantwortlich:** Product Team  
**Review-Zyklus:** Wöchentlich

