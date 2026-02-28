# Security Best Practices für payments.mojo

## Übersicht

Dieses Dokument beschreibt die Best Practices für die Sicherheit des Order Hub (Payments Service) Systems.

## Secrets Management

### Kritische Secrets

Folgende Secrets müssen in Production gesetzt werden:

1. **API_KEY_SECRET**: API-Key-Secret für Authentifizierung (min. 32 Zeichen)
2. **JWT_SECRET**: JWT-Signing-Secret (min. 32 Zeichen)
3. **ENCRYPTION_KEY**: Encryption Key für sensible Daten (min. 32 Zeichen)
4. **CALLBACK_SECRET**: Secret für Callback-Validierung (min. 32 Zeichen)
5. **DB_PASSWORD**: Datenbank-Passwort (min. 32 Zeichen)
6. **STRIPE_SECRET_KEY**: Stripe API Secret Key
7. **BTCPAY_API_KEY**: BTCPay API Key

### Secrets generieren

```bash
# Generiere starke Secrets (32 Zeichen)
openssl rand -base64 32

# Generiere Encryption Keys (64 Zeichen Hex)
openssl rand -hex 32
```

### Secrets-Validierung

Das System sollte bei Start validieren, ob Default-Secrets verwendet werden:

- **Development**: Warnung wird ausgegeben
- **Production**: Deployment sollte blockiert werden, wenn Default-Secrets erkannt werden

### Secrets in .env

**WICHTIG**: Die `.env` Datei ist bereits in `.gitignore` und sollte **niemals** committet werden!

```bash
# .env Beispiel
API_KEY_SECRET=<starkes-secret-32-zeichen>
JWT_SECRET=<starkes-secret-32-zeichen>
ENCRYPTION_KEY=<starkes-secret-32-zeichen>
CALLBACK_SECRET=<starkes-secret-32-zeichen>
DB_PASSWORD=<starkes-passwort-32-zeichen>
STRIPE_SECRET_KEY=<stripe-secret-key>
BTCPAY_API_KEY=<btcpay-api-key>
```

## Backup-Verschlüsselung

### GPG-Verschlüsselung

Backups können optional mit GPG verschlüsselt werden:

```bash
# 1. GPG-Key erstellen (falls noch nicht vorhanden)
gpg --full-generate-key

# 2. Key-ID notieren
gpg --list-keys

# 3. In .env setzen
GPG_KEY_ID=<your-gpg-key-id>

# 4. Backup wird automatisch verschlüsselt
./scripts/backup-database.sh
```

## Offsite-Backups (S3)

### AWS S3 Setup

```bash
# 1. AWS CLI installieren
# 2. AWS Credentials konfigurieren
aws configure

# 3. S3 Bucket erstellen
aws s3 mb s3://payments-mojo-backups

# 4. In .env setzen
AWS_S3_BUCKET=payments-mojo-backups

# 5. Backup wird automatisch hochgeladen
./scripts/backup-database.sh
```

## ## API Security

### API-Key-Authentifizierung

- Alle Endpunkte (außer Webhooks & Health) erfordern API-Key
- API-Keys werden als Bearer Token im Authorization-Header übermittelt
- Rate Limiting: 100 Requests pro 15 Minuten (standard)

### Webhook-Signatur-Validierung

- Stripe Webhooks: Signatur-Validierung über Stripe-Signatur-Header
- BTCPay Webhooks: Signatur-Validierung über BTCPay-Signatur-Header

### Idempotenz

- Kritische Endpunkte unterstützen Idempotency-Key Header
- Verhindert doppelte Verarbeitung bei wiederholten Requests

## Datenbank-Sicherheit

### PostgreSQL Konfiguration

- Datenbank nur über Docker-Netzwerk erreichbar (kein externer Port)
- Starke Passwörter für DB-User
- Regelmäßige Backups
- Verschlüsselte Backups für Offsite-Storage

### Datenbank-Zugriff

```bash
# Datenbank ist nur intern erreichbar
# Kein externer Port exponiert
# Zugriff nur über Docker-Netzwerk
```

## SSL/TLS

### HTTPS-Konfiguration

- Service läuft hinter Traefik mit SSL
- Let's Encrypt Zertifikate
- Automatische Zertifikatserneuerung
- HTTPS-Only (HTTP → HTTPS Redirect)

## Security Headers

Das System verwendet Traefik für Security Headers:

- X-Content-Type-Options: nosniff
- X-Frame-Options: SAMEORIGIN
- X-XSS-Protection: 1; mode=block
- Strict-Transport-Security (wenn HTTPS)
- Referrer-Policy: strict-origin-when-cross-origin

## Rate Limiting

### Traefik Rate Limiting

Rate Limiting sollte auf Traefik-Ebene konfiguriert werden:

- Standard: 100 Requests pro 15 Minuten
- Strict: 20 Requests pro 15 Minuten (für kritische Endpunkte)

## Logging Best Practices

### Log-Levels

- **error**: Kritische Fehler, die sofortige Aufmerksamkeit benötigen
- **warn**: Warnungen, die überwacht werden sollten
- **info**: Informative Nachrichten (Standard)
- **debug**: Detaillierte Debug-Informationen (nur Development)

### Log-Sicherheit

**WICHTIG**: Logs enthalten keine vollständigen Secrets!

- Secrets werden niemals geloggt
- Passwörter werden nur als Hash/Prefix geloggt
- Encryption Keys werden niemals geloggt

## Incident Response

### Bei kompromittiertem Secret

1. **Sofort ändern**: Secret in `.env` ändern
2. **Container neu starten**: `docker compose restart`
3. **Backup prüfen**: Stelle sicher, dass Backups nicht kompromittiert sind
4. **Audit-Logs prüfen**: Prüfe Docker-Logs für verdächtige Aktivitäten
5. **Alle Secrets rotieren**: Ändere alle Secrets

### Bei Datenbank-Kompromittierung

1. **Backup prüfen**: Stelle sicher, dass Backups nicht kompromittiert sind
2. **Datenbank isolieren**: Isoliere Datenbank vom Netzwerk
3. **Backup wiederherstellen**: Stelle sauberes Backup wieder her
4. **Alle Secrets rotieren**: Ändere alle Secrets
5. **Audit-Logs analysieren**: Analysiere Docker-Logs für Angriffsvektor

## Checkliste

### Vor Production-Deployment

- [ ] Alle Secrets in `.env` gesetzt (keine Default-Werte)
- [ ] Secrets mindestens 32 Zeichen lang
- [ ] `.env` in `.gitignore` (nicht committet)
- [ ] Backup-Strategie implementiert
- [ ] Backup-Cronjob eingerichtet
- [ ] GPG-Verschlüsselung eingerichtet (optional, aber empfohlen)
- [ ] S3-Upload konfiguriert (optional, aber empfohlen)
- [ ] SSL/TLS konfiguriert
- [ ] Health Checks funktionieren
- [ ] Monitoring eingerichtet

### Regelmäßige Wartung

- [ ] **Wöchentlich**: Backup-Status prüfen
- [ ] **Monatlich**: Restore-Test durchführen
- [ ] **Quartal**: Secrets-Review
- [ ] **Jährlich**: Security-Audit

## Weitere Ressourcen

- [Backup-Strategie](BACKUP.md)
- [README.md](../README.md)

---

**Letzte Aktualisierung**: $(date)
**Verantwortlich**: DevOps Team
