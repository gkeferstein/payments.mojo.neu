# Datenbank-Migrationen

## Verzeichnisstruktur

Das Projekt verwendet Migrationen im Hauptverzeichnis:

### `/src/infrastructure/database/migrations/`
- **Knexfile:** `/knexfile.js` (im Projekt-Root)
- **Zweck:** Alle Migrationen für das gesamte Projekt (Orders, Payments, Invoices, etc.)

## Aktive Migrationen

Alle Migrationen werden im Hauptverzeichnis verwaltet:
- **Hauptprojekt** (`payments.mojo`) → verwendet `src/infrastructure/database/migrations/`

## Migrationen-Status

### order-hub Verzeichnis:
- 001-011: Core-Tabellen (customers, orders, payments, etc.)
- 012: audit_log Tabelle
- 013: channel_configs Erweiterung (Order Channel Config)

### src Verzeichnis:
- 001-017: Alle Core-Tabellen + Invoices
- 018: audit_log Tabelle (Kopie)
- 019: channel_configs Erweiterung (Kopie)

## Wichtige Migrationen

### audit_log Tabelle
- **Migration:** 012 (order-hub) / 018 (src)
- **Zweck:** Zentrale Audit-Log Tabelle für alle kritischen Änderungen
- **Tabellen:** `audit_log`

### channel_configs Erweiterung
- **Migration:** 013 (order-hub) / 019 (src)
- **Zweck:** Order Channel Konfiguration (API Keys, Webhooks)
- **Tabellen:** `channel_configs` (erweitert)

## Migrationen ausführen

### Backend-Service (order-hub):
```bash
cd order-hub
npm run migrate
```

### Hauptprojekt:
```bash
npm run migrate
```

## Hinweise

- Beide Verzeichnisse sollten synchron gehalten werden
- Neue Migrationen sollten in beiden Verzeichnissen erstellt werden
- Migrationen-Nummern sollten konsistent sein (gleiche Nummer = gleiche Migration)











