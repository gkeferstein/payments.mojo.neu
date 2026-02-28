# DSGVO Integration - Implementierungs-Zusammenfassung

## ✅ Abgeschlossene Implementierung

### 1. payments.mojo - Internal API Endpoints

**Migrationen:**

- ✅ `040_create_customer_clerk_mapping.ts` - Mapping zwischen Customer und Clerk User ID
- ✅ `041_add_customer_anonymization.ts` - Anonymisierungs-Felder in customers Tabelle

**Services:**

- ✅ `CustomerClerkMappingRepository` - Mapping-Verwaltung
- ✅ `GdprService` - DSGVO-Funktionalität (Export, Anonymisierung, Data Portability)

**API Endpoints:**

- ✅ `GET /api/internal/gdpr/export/:customerId` - Datenexport
- ✅ `GET /api/internal/gdpr/export-by-clerk/:clerkUserId` - Export per Clerk ID
- ✅ `POST /api/internal/gdpr/anonymize/:customerId` - Anonymisierung
- ✅ `POST /api/internal/gdpr/anonymize-by-clerk/:clerkUserId` - Anonymisierung per Clerk ID
- ✅ `GET /api/internal/gdpr/data-portability/:customerId?format=json|csv|xml` - Datenübertragbarkeit
- ✅ `GET /api/internal/gdpr/data-portability-by-clerk/:clerkUserId?format=json|csv|xml` - Datenübertragbarkeit per Clerk ID

**Authentifizierung:**

- ✅ Alle Endpoints verwenden `SERVICE_API_KEY` (Service-to-Service Auth)

---

### 2. accounts.mojo - Integration

**PaymentsClient Erweiterungen:**

- ✅ `getGdprExport(clerkUserId)` - Holt Datenexport von payments.mojo
- ✅ `anonymizeCustomer(clerkUserId, reason, requestId)` - Anonymisiert Customer in payments.mojo
- ✅ `getDataPortability(clerkUserId, format)` - Holt Datenübertragbarkeits-Export

**Data Export Service:**

- ✅ `processDataExport()` - Verarbeitet DSGVO Export-Anfragen
  - Kombiniert Daten aus accounts.mojo, payments.mojo, kontakte.mojo
  - Generiert ZIP-Datei mit JSON und CSV
  - Speichert Download-URL

- ✅ `processAccountDeletion()` - Verarbeitet Löschungs-Anfragen
  - Anonymisiert Daten in payments.mojo
  - Löscht/Anonymisiert in kontakte.mojo (SSOT)
  - Soft-Delete in accounts.mojo

**Data Routes Integration:**

- ✅ Export-Request verarbeitet jetzt payments.mojo Daten
- ✅ Delete-Request verarbeitet jetzt payments.mojo Anonymisierung

---

## 📋 Nächste Schritte

### 1. Migrationen ausführen

```bash
cd /root/projects/payments.mojo
npm run migrate
```

### 2. Environment-Variablen konfigurieren

> ⚠️ **SICHERHEITSWARNUNG**
> 
> Die folgenden `.env`-Beispiele enthalten **NUR PLATZHALTER** für Demonstrationszwecke. Diese Werte dürfen **NIEMALS** in Produktion verwendet werden!
> 
> **Kritische Sicherheitsanforderungen:**
> - Generiere starke, eindeutige Secrets für jede Umgebung (dev/staging/prod)
> - Verwende Secrets-Management-Lösungen (z.B. HashiCorp Vault, AWS Secrets Manager, Azure Key Vault)
> - **NIEMALS** Secrets in Git-Repositories committen oder in geteilten Dateien speichern
> - Separate Credentials für jede Umgebung verwenden
> - Regelmäßige Rotation und Auditierung der Secrets durchführen
> 
> **Methoden zur Generierung sicherer Secrets:**
> 
> ```bash
> # OpenSSL (empfohlen für API Keys)
> openssl rand -hex 32
> 
> # UUID v4 (für eindeutige Identifikatoren)
> uuidgen
> 
> # Oder verwende einen Secrets Manager mit automatischer Rotation
> ```
> 
> **Weitere Informationen:**
> - [HashiCorp Vault Dokumentation](https://www.vaultproject.io/docs)
> - [AWS Secrets Manager Best Practices](https://docs.aws.amazon.com/secretsmanager/latest/userguide/best-practices.html)
> - [OWASP Secret Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html)

**payments.mojo/.env:**

```env
# ⚠️ PLATZHALTER - Ersetze mit starkem, eindeutigem Secret!
SERVICE_API_KEY=shared_secret_key_123  # Muss mit accounts.mojo übereinstimmen
```

**accounts.mojo/.env:**

```env
# ⚠️ PLATZHALTER - Ersetze mit starkem, eindeutigem Secret!
PAYMENTS_API_KEY=shared_secret_key_123  # = SERVICE_API_KEY in payments.mojo
PAYMENTS_API_URL=https://payments.mojo-institut.de/api/v1
```

### 3. Dependencies installieren (accounts.mojo)

```bash
cd /root/projects/accounts.mojo/apps/api
npm install archiver @types/archiver
```

### 4. Testing

**Manuelle Tests:**

1. Export-Anfrage in accounts.mojo erstellen
2. Prüfen, ob payments.mojo Daten inkludiert sind
3. Löschungs-Anfrage erstellen
4. Prüfen, ob Customer in payments.mojo anonymisiert wurde

**API Tests:**
```bash
# Test Export
curl -X GET "http://localhost:3000/api/internal/gdpr/export-by-clerk/USER_XXX" \
  -H "Authorization: Bearer SERVICE_API_KEY"

# Test Anonymisierung
curl -X POST "http://localhost:3000/api/internal/gdpr/anonymize-by-clerk/USER_XXX" \
  -H "Authorization: Bearer SERVICE_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"reason": "DSGVO deletion request", "request_id": "req_123"}'
```

---

## 🔧 Konfiguration

### Service-to-Service Authentication

**payments.mojo:**

- Verwendet `SERVICE_API_KEY` aus Environment
- Middleware: `authenticateServiceApiKey()`
- Header: `Authorization: Bearer <SERVICE_API_KEY>`

**accounts.mojo:**

- Verwendet `PAYMENTS_API_KEY` (muss = `SERVICE_API_KEY` in payments.mojo)
- Client: `PaymentsClient` mit automatischer Authentifizierung

---

## 📊 Datenfluss

### DSGVO Export (Art. 15)
```
User → accounts.mojo → payments.mojo (GET /api/internal/gdpr/export-by-clerk/:clerkUserId)
                    → kontakte.mojo (GET /api/v1/me/consents)
                    → Kombiniert alle Daten
                    → Generiert ZIP
                    → Speichert Download-URL
```

### DSGVO Löschung (Art. 17)
```
User → accounts.mojo → payments.mojo (POST /api/internal/gdpr/anonymize-by-clerk/:clerkUserId)
                    → kontakte.mojo (DELETE /api/v1/me)
                    → Soft-Delete in accounts.mojo
```

### Datenübertragbarkeit (Art. 20)
```
User → accounts.mojo → payments.mojo (GET /api/internal/gdpr/data-portability-by-clerk/:clerkUserId?format=json|csv|xml)
                    → Kombiniert mit anderen Daten
                    → Liefert maschinenlesbares Format
```

---

## ✅ Checkliste

### payments.mojo

- [x] Migrationen erstellt
- [x] GDPR Service implementiert
- [x] Internal API Endpoints erstellt
- [x] Service-Auth Middleware konfiguriert
- [x] Customer Interface erweitert
- [ ] Migrationen ausgeführt
- [ ] Tests geschrieben

### accounts.mojo

- [x] PaymentsClient erweitert
- [x] Data Export Service erstellt
- [x] Data Routes integriert
- [ ] archiver Dependency installiert
- [ ] Tests geschrieben
- [ ] Background-Job Queue implementiert (optional)

---

## 🔗 Referenzen

- [DSGVO Integration Dokumentation](./DSGVO_INTEGRATION.md)
- [DSGVO & GoBD Compliance](./DSGVO_GOBD_COMPLIANCE.md)
- [accounts.mojo PaymentsClient](../../accounts.mojo/apps/api/src/clients/payments.ts)
- [payments.mojo GDPR Service](../src/domains/customer/services/gdpr.service.ts)



