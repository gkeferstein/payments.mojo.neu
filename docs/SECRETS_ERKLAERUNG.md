# Secrets Erklärung - payments.mojo

## Übersicht

Diese Dokumentation erklärt, welche Secrets benötigt werden, wofür sie verwendet werden und wie man sie generiert.

## 🔐 Kritische Secrets (MUSS in Production gesetzt werden)

### 1. `DB_PASSWORD`
**Was:** Datenbank-Passwort für PostgreSQL  
**Wofür:** Authentifizierung beim Zugriff auf die Datenbank  
**Wo verwendet:** Datenbankverbindung (`src/infrastructure/database/connection.ts`)  
**Generierung:**
```bash
openssl rand -base64 32
```
**Beispiel:** `aB3xY9mK2pL8nQ5rT7vW1zC4dF6gH0j`

---

### 2. `API_KEY_SECRET`
**Was:** Secret für API Key Hashing und Validierung  
**Wofür:** 
- Hashen von API Keys, die über die UI erstellt werden
- Validierung von API Key Requests
- Sicherstellung, dass API Keys nicht im Klartext gespeichert werden

**Wo verwendet:**
- `src/infrastructure/auth/tenant-api-key.service.ts` - API Key Hashing
- `src/api/middleware/auth.middleware.ts` - API Key Validierung

**Generierung:**
```bash
openssl rand -base64 32
```
**Beispiel:** `xK9mP2qL5nR8tV1wY4zA7bC0dE3fG6h`

---

### 3. `JWT_SECRET`
**Was:** Secret für JWT Token Signing  
**Wofür:**
- Signieren von JWT Tokens für Service-to-Service Authentifizierung
- Verifizierung von JWT Tokens von anderen Services (z.B. accounts.mojo)

**Wo verwendet:**
- `src/api/middleware/service-auth.middleware.ts` - JWT Signing/Verification
- Service-to-Service Kommunikation

**Generierung:**
```bash
openssl rand -base64 32
```
**Beispiel:** `mP5qL8nR2tV6wY9zA3bC7dE1fG4hJ0k`

---

### 4. `ENCRYPTION_KEY` ⚠️ **WICHTIGSTER KEY**
**Was:** Master Key für Verschlüsselung sensibler Daten  
**Wofür:**
- Verschlüsselung von Payment Provider API Keys (Stripe, BTCPay)
- Verschlüsselung von Channel API Keys (WooCommerce, POS)
- Verschlüsselung aller sensiblen Daten, die in der Datenbank gespeichert werden

**Wo verwendet:**
- `src/infrastructure/config/encryption.service.ts` - AES-256-GCM Verschlüsselung
- `src/domains/provider/services/provider.service.ts` - Payment Provider Keys
- `src/infrastructure/config/channel-config.service.ts` - Channel API Keys

**⚠️ WICHTIG:**
- **MUSS mindestens 32 Zeichen lang sein**
- **NIEMALS ändern, wenn bereits Daten verschlüsselt wurden!** (Daten würden nicht mehr entschlüsselt werden können)
- **Sicher aufbewahren** - Verlust = Verlust aller verschlüsselten Daten

**Generierung:**
```bash
openssl rand -base64 32
# Oder für Hex-Format (64 Zeichen):
openssl rand -hex 32
```
**Beispiel:** `kL9mP2qR5nT8vW1yZ4aB7cD0eF3gH6i` (Base64) oder `a1b2c3d4e5f6...` (Hex, 64 Zeichen)

---

### 5. `CALLBACK_SECRET`
**Was:** Secret für Callback/Webhook Validierung  
**Wofür:**
- HMAC-Signatur für Callbacks von Payment Providern
- Validierung, dass Callbacks wirklich von den erwarteten Services kommen
- Schutz vor gefälschten Webhooks

**Wo verwendet:**
- `src/infrastructure/callback/callback.service.ts` - Callback Validierung
- Webhook Signature Verification

**Generierung:**
```bash
openssl rand -base64 32
```
**Beispiel:** `pQ8mR2tV5wY9zA3bC7dE1fG4hJ0kL6n`

---

## 🔑 Optionale Secrets (für spezifische Features)

### 6. `STRIPE_SECRET_KEY`
**Was:** Stripe API Secret Key  
**Wofür:** 
- Kommunikation mit Stripe API
- Erstellen von Payments, Refunds, etc.
- Stripe Connect Integration

**Wo verwendet:**
- `src/domains/payment/services/stripe.service.ts`
- Payment Processing

**Woher:** Stripe Dashboard → API Keys → Secret Key

---

### 7. `CLERK_SECRET_KEY`
**Was:** Clerk Secret Key für JWT-Verifizierung  
**Wofür:**
- Verifizierung von Clerk JWT Tokens
- Single Sign-On (SSO) Authentifizierung
- User-Suche über Clerk API

**Wo verwendet:**
- `src/api/middleware/clerk-auth.middleware.ts`
- `src/api/v1/users/users.controller.ts`

**Woher:** Clerk Dashboard → API Keys → Secret Key

---

## 📋 Zusammenfassung

| Secret | Länge | Kritisch | Verwendung |
|--------|-------|----------|------------|
| `DB_PASSWORD` | 32+ | ✅ Ja | Datenbank-Zugriff |
| `API_KEY_SECRET` | 32+ | ✅ Ja | API Key Hashing |
| `JWT_SECRET` | 32+ | ✅ Ja | JWT Signing |
| `ENCRYPTION_KEY` | 32+ | ✅✅ **KRITISCH** | Verschlüsselung aller sensiblen Daten |
| `CALLBACK_SECRET` | 32+ | ✅ Ja | Webhook Validierung |
| `STRIPE_SECRET_KEY` | - | ⚠️ Optional | Stripe Integration |
| `CLERK_SECRET_KEY` | - | ⚠️ Optional | SSO Authentifizierung |

---

## 🛠️ Secrets generieren (alle auf einmal)

```bash
# Generiere alle Secrets auf einmal
echo "DB_PASSWORD=$(openssl rand -base64 32)"
echo "API_KEY_SECRET=$(openssl rand -base64 32)"
echo "JWT_SECRET=$(openssl rand -base64 32)"
echo "ENCRYPTION_KEY=$(openssl rand -base64 32)"
echo "CALLBACK_SECRET=$(openssl rand -base64 32)"
```

**Oder als Script:**
```bash
cat > generate-secrets.sh << 'EOF'
#!/bin/bash
echo "# Secrets generiert am $(date)"
echo ""
echo "DB_PASSWORD=$(openssl rand -base64 32)"
echo "API_KEY_SECRET=$(openssl rand -base64 32)"
echo "JWT_SECRET=$(openssl rand -base64 32)"
echo "ENCRYPTION_KEY=$(openssl rand -base64 32)"
echo "CALLBACK_SECRET=$(openssl rand -base64 32)"
EOF

chmod +x generate-secrets.sh
./generate-secrets.sh
```

---

## ⚠️ Wichtige Hinweise

1. **ENCRYPTION_KEY niemals ändern!**
   - Wenn bereits Daten verschlüsselt wurden, können sie nicht mehr entschlüsselt werden
   - Nur bei komplett neuer Installation ändern

2. **Secrets niemals committen!**
   - `.env` ist bereits in `.gitignore`
   - Niemals Secrets in Code oder Dokumentation committen

3. **Jedes Secret nur einmal verwenden!**
   - Nicht `API_KEY_SECRET` für `JWT_SECRET` verwenden
   - Jedes Secret hat einen spezifischen Zweck

4. **Production vs. Development:**
   - In Production MÜSSEN alle kritischen Secrets gesetzt sein
   - In Development können Default-Werte verwendet werden (mit Warnung)

---

## 📍 Wo werden Secrets gesetzt?

**Auf Production-Server:**
```bash
cd /root/projects/payments.mojo
nano .env  # Oder vim/vi

# Füge alle Secrets hinzu:
DB_PASSWORD=<generiertes-secret>
API_KEY_SECRET=<generiertes-secret>
JWT_SECRET=<generiertes-secret>
ENCRYPTION_KEY=<generiertes-secret>
CALLBACK_SECRET=<generiertes-secret>
```

**In GitHub Actions (CI/CD):**
- Secrets werden als GitHub Secrets gespeichert
- Werden automatisch als Environment Variables gesetzt
- Siehe `.github/workflows/ci-release.yml`

