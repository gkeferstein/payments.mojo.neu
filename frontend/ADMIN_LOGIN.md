# Admin-Login - Order Hub Admin

## Wie funktioniert der Login?

Der Order Hub Admin verwendet **kein traditionelles Username/Password-System**. 
Stattdessen wird ein **API-Key** für die Authentifizierung verwendet.

## Wo finde ich den API-Key?

Der API-Key wurde bei der Initialisierung erstellt und ist dokumentiert in:
- `docs/API_KEY_SETUP_COMPLETE.md` (im Hauptverzeichnis des Projekts)

**Aktueller Admin-Key**: `mojo_bec2e11876014a5d0dac3059afabbdf6`

⚠️ **Wichtig**: Speichere diesen Key sicher! Er wird nicht erneut angezeigt.

## Login-Schritte

1. Öffne `https://dev.payments.mojo-institut.de/#/login`
2. Im "API Key" Feld den Admin-Key eingeben: `mojo_bec2e11876014a5d0dac3059afabbdf6`
3. Auf "Login" klicken
4. Der Key wird im Browser-LocalStorage gespeichert und für zukünftige Requests verwendet

## Wie funktioniert die Authentifizierung technisch?

- Der API-Key wird im Login-Feld als "username" eingegeben (Passwort-Feld wird ignoriert)
- Nach erfolgreichem Login wird der Key im `localStorage` unter dem Schlüssel `apiKey` gespeichert
- Alle API-Requests werden automatisch mit dem Header `Authorization: Bearer <api-key>` gesendet
- Bei 401/403 Fehlern wird der User automatisch zum Login zurückgeleitet

## Weitere API-Keys erstellen

Zusätzliche API-Keys können erstellt werden:

### Via API (benötigt gültigen API-Key):

```bash
curl -X POST https://dev.payments.mojo-institut.de/api/v1/api-keys \
  -H "Authorization: Bearer mojo_bec2e11876014a5d0dac3059afabbdf6" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "WooCommerce Integration",
    "description": "API key for WooCommerce plugin"
  }'
```

### Via Script (nach Container-Update):

```bash
cd order-hub
npm run create-api-key "Key Name"
```

## Troubleshooting

### Problem: Login schlägt fehl

1. **Prüfe ob der API-Key korrekt ist**: 
   - Key muss mindestens 10 Zeichen lang sein
   - Keine Leerzeichen am Anfang/Ende
   - Key muss in der Datenbank existieren und aktiv sein

2. **Prüfe Browser-LocalStorage**:
   - DevTools → Application → Local Storage
   - Sollte `apiKey` enthalten nach erfolgreichem Login

3. **Prüfe Network-Tab**:
   - Request Headers → Sollte `Authorization: Bearer <key>` enthalten
   - Response sollte nicht 401/403 sein

4. **Prüfe Backend-Logs**:
   ```bash
   docker logs order-hub-backend --tail 50 | grep -i "api.*key"
   ```

### Problem: Key wird nicht akzeptiert

1. Prüfe ob Key korrekt kopiert wurde (keine Leerzeichen)
2. Prüfe ob Key in DB aktiv ist (`is_active = true`)
3. Prüfe Backend-Logs für Validierungs-Fehler

## Weitere Informationen

- Siehe auch: `docs/API_KEY_SETUP.md` für allgemeine API-Key Informationen
- API-Key Setup abgeschlossen: `docs/API_KEY_SETUP_COMPLETE.md`

