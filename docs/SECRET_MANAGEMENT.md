# Secret Management Strategie

## Übersicht

Das payments.mojo System verwendet eine zweistufige Secret Management Strategie:

1. **System-Level Secrets** → `.env` Datei (mit `.gitignore`)
2. **Application-Level Secrets** → Verschlüsselt in Datenbank (UI-verwaltet)

## System-Level Secrets (.env)

Diese Secrets werden in der `.env` Datei gespeichert und sind **NICHT** in Git committed (`.gitignore`).

### Beispiele:
- `DB_HOST`, `DB_USER`, `DB_PASSWORD` - Datenbank-Credentials
- `ENCRYPTION_KEY` - Master Key für Verschlüsselung (mindestens 32 Zeichen)
- `API_KEY_SECRET` - Secret für API Key Hashing
- `SANDBOX_MODE` - System-Konfiguration
- `PORT` - Server-Port

### Warum .env?
- System-Konfiguration, die beim Deployment gesetzt wird
- Master Keys, die nicht über UI verwaltet werden sollten
- Einmalige Konfiguration pro Umgebung

## Application-Level Secrets (verschlüsselt in DB)

Diese Secrets werden über die UI verwaltet und **verschlüsselt** in der Datenbank gespeichert.

### Beispiele:
- **Payment Provider API Keys** (Stripe, BTCPay)
  - Verwaltet über: Settings → Payment Providers
  - Verschlüsselt mit: `ENCRYPTION_KEY` aus .env
  - Tabelle: `payment_providers`

- **Order Channel API Keys** (WooCommerce, POS, B2B)
  - Verwaltet über: Settings → Channels
  - Verschlüsselt mit: `ENCRYPTION_KEY` aus .env
  - Tabelle: `channel_configs`

### Warum verschlüsselt in DB?
- Kann über UI rotiert werden ohne Deployment
- Audit-Logging für alle Änderungen
- Keine Secrets in Git (weder .env noch Code)
- Einfache Verwaltung für mehrere Umgebungen

## Verschlüsselung

### Encryption Service
- **Service:** `/src/infrastructure/config/encryption.service.ts`
- **Algorithmus:** AES-256-GCM
- **Key:** `ENCRYPTION_KEY` aus .env (Master Key)
- **Format:** `iv:authTag:encryptedText` (hex encoded)

### Verwendung

```typescript
import { encryptionService } from './infrastructure/config/encryption.service';

// Verschlüsseln
const encrypted = encryptionService.encrypt('my-secret-key');

// Entschlüsseln
const decrypted = encryptionService.decrypt(encrypted);

// Automatisch prüfen ob bereits verschlüsselt
const safeEncrypt = encryptionService.encryptIfNeeded(value);
const safeDecrypt = encryptionService.decryptIfNeeded(encryptedValue);
```

## Best Practices

### DO:
- ✅ System-Secrets in `.env` mit `.gitignore`
- ✅ Application-Secrets verschlüsselt in DB
- ✅ `ENCRYPTION_KEY` mindestens 32 Zeichen, zufällig generiert
- ✅ Secrets rotieren regelmäßig
- ✅ Audit-Logging für alle Secret-Änderungen aktiviert

### DON'T:
- ❌ Secrets in Git committen (weder .env noch Code)
- ❌ Secrets in Logs ausgeben
- ❌ Default-Werte in Production verwenden
- ❌ Verschlüsselte Secrets in UI anzeigen (nur `***`)

## Migration von .env zu DB

Wenn ein Secret von .env zu DB migriert werden soll:

1. Secret über UI in Settings eingeben
2. System verwendet DB-Wert (falls vorhanden)
3. .env-Wert kann als Fallback bleiben (für Migration)
4. Nach erfolgreicher Migration: .env-Wert entfernen

## Enterprise-Optionen

Für sehr große Umgebungen können externe Secret Management Services verwendet werden:

- AWS Secrets Manager
- HashiCorp Vault
- Azure Key Vault
- Kubernetes Secrets

Die aktuelle Architektur erlaubt einen späteren Wechsel, da Verschlüsselung zentralisiert ist.











