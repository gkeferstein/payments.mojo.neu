## Roadmap (versionsbasiert)

Diese Roadmap ist **nicht zeitbasiert**, sondern **versionsbasiert**. Ziel ist maximale Klarheit über Reihenfolge und Scope – ohne Datumsversprechen.

### Single Source of Truth

- **UI (Admin Dashboard)**: `order-hub-admin/src/app/(dashboard)/roadmap/page.tsx`
- **Roadmap-Daten (Quelle)**: `order-hub-admin/src/lib/roadmap.ts`

Bitte Roadmap-Inhalte **nur** in `order-hub-admin/src/lib/roadmap.ts` ändern. Die UI rendert diese Daten direkt.

### Prinzipien

- **Versionsbasiert statt zeitbasiert**: Keine Quartale/Monate in der Roadmap.
- **Nacheinanderabarbeitung**: Versionen werden in Reihenfolge abgearbeitet (kein paralleles „alles ein bisschen“).
- **Messbare Ziele**: Jede Zeile soll als Akzeptanzkriterium taugen („done“ ist prüfbar).
- **Transparenz**: Scope kann angepasst werden, aber nur bewusst und dokumentiert.

### Definition of Done (DoD) pro Version

Eine Version gilt als abgeschlossen, wenn:

- **Staging-Deployment stabil** ist (CI grün, keine manuellen Workarounds nötig).
- **Keine bekannten Blocker** für die in der Version genannten Ziele existieren.
- **Monitoring/Logs** keine wiederkehrenden Fehler-Spikes zeigen (Fehler-Spam behoben).
- **Akzeptanzkriterien** für jedes Roadmap-Ziel erfüllt sind (Testfälle/Checkliste vorhanden).

### Roadmap-Inhalte

#### v0.4 – Stabilität & WooCommerce/Stats fertig

- Alle Bugfixes der bisherigen Funktionen abgeschlossen
- WooCommerce-Kanal trackt Bestellungen sauber und erstellt Invoices
- Statistikmodul funktioniert sauber

#### v0.5 – Steuerberater-Report

- Steuerberaterreport mit optionaler automatischer E-Mail monatlich an den Steuerberater

#### v0.6 – Steuerberechnung & Rücklagen-Vorschau

- Steuerberechnung und Vorschau zur cleveren Rücklagenbildung

#### v0.7 – POS & automatischer Rechnungsversand

- POS App integriert und nutzbar per Handy/Tablet, um direkt und ohne Kartenterminal Kartenzahlungen anzunehmen
- Automatischer Rechnungsversand an den Kunden

#### v0.8 – Ausgabenmodul (OCR) & Belegexport

- Ausgabenmodul mit OCR-Belegscanner, automatischer Sortierung und Klassifizierung in einfacher Sprache
- Automatischer Versand aller Belege als ZIP für Steuerberater mit sortierten Hinweisen zur Buchung

### Pflegeprozess (immer gleich)

Wenn eine Version fertig ist:

- **Scope prüfen**: Stimmen die Ziele noch? (Wenn nicht: Änderungsnotiz im PR.)
- **Nächste Version aktiv**: `v0.x` bleibt in der Liste, die Reihenfolge ist die Priorisierung.
- **Neue Version ergänzen**: Unten anhängen (z.B. `v0.9`), wenn der Scope klar ist.

