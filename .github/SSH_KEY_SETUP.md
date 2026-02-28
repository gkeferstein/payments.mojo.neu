# SSH Key Setup für Production Deployment

## 🔑 SSH Private Key vom Production-Server abrufen

### Option 1: Bestehenden SSH Key verwenden

Falls bereits ein SSH Key auf dem Production-Server existiert:

```bash
# Auf Production-Server einloggen
ssh root@<PRODUCTION_SERVER_IP>

# Prüfe ob SSH Keys existieren
ls -la ~/.ssh/

# Zeige Private Key an (für GitHub Secrets)
cat ~/.ssh/id_rsa
# ODER
cat ~/.ssh/id_ed25519

# Zeige Public Key an (für authorized_keys)
cat ~/.ssh/id_rsa.pub
# ODER
cat ~/.ssh/id_ed25519.pub
```

### Option 2: Neuen SSH Key generieren

Falls noch kein SSH Key existiert oder ein neuer generiert werden soll:

```bash
# Auf Production-Server einloggen
ssh root@<PRODUCTION_SERVER_IP>

# Generiere neuen SSH Key (ED25519 empfohlen)
ssh-keygen -t ed25519 -C "github-actions-payments.mojo" -f ~/.ssh/id_ed25519_github

# ODER RSA (falls ED25519 nicht unterstützt wird)
ssh-keygen -t rsa -b 4096 -C "github-actions-payments.mojo" -f ~/.ssh/id_rsa_github

# Zeige Private Key an (KOPIERE DIESEN FÜR GITHUB SECRETS)
cat ~/.ssh/id_ed25519_github
# ODER
cat ~/.ssh/id_rsa_github

# Zeige Public Key an
cat ~/.ssh/id_ed25519_github.pub
# ODER
cat ~/.ssh/id_rsa_github.pub
```

## 📋 Schritt-für-Schritt Anleitung

### 1. Auf Production-Server einloggen

```bash
ssh root@<PRODUCTION_SERVER_IP>
```

### 2. Prüfe ob SSH Keys existieren

```bash
ls -la ~/.ssh/
```

**Erwartete Ausgabe:**
- `id_rsa` / `id_rsa.pub` (RSA Key)
- `id_ed25519` / `id_ed25519.pub` (ED25519 Key)
- `authorized_keys` (bereits autorisierte Keys)

### 3. Private Key anzeigen

```bash
# Für RSA Key
cat ~/.ssh/id_rsa

# ODER für ED25519 Key
cat ~/.ssh/id_ed25519
```

**WICHTIG**: Kopiere den gesamten Output inklusive:
- `-----BEGIN OPENSSH PRIVATE KEY-----` (oder `-----BEGIN RSA PRIVATE KEY-----`)
- Alle Zeilen dazwischen
- `-----END OPENSSH PRIVATE KEY-----` (oder `-----END RSA PRIVATE KEY-----`)

### 4. Public Key anzeigen (optional, für authorized_keys)

```bash
# Für RSA Key
cat ~/.ssh/id_rsa.pub

# ODER für ED25519 Key
cat ~/.ssh/id_ed25519.pub
```

## 🔐 GitHub Secrets setzen

### 1. Private Key in GitHub Secrets setzen

1. Gehe zu: `https://github.com/gkeferstein/payments.mojo/settings/secrets/actions`
2. Klicke auf "New repository secret"
3. Name: `SSH_PRIVATE_KEY`
4. Value: **Füge den kompletten Private Key ein** (aus Schritt 3)
5. Klicke auf "Add secret"

### 2. Production Server IP/Hostname setzen

1. Klicke auf "New repository secret"
2. Name: `DEPLOY_SERVER`
3. Value: IP-Adresse oder Hostname des Production-Servers
   - Beispiel: `123.456.789.0`
   - ODER: `prod.mojo-institut.de`
4. Klicke auf "Add secret"

## ✅ Test der SSH-Verbindung

Nach dem Setzen der Secrets kannst du die Verbindung testen:

```bash
# Lokal auf deinem Rechner (mit dem Public Key)
ssh -i ~/.ssh/id_rsa root@<PRODUCTION_SERVER_IP>
```

Oder über GitHub Actions testen (nach dem ersten Deployment-Versuch).

## 🔒 Sicherheitshinweise

- **NIEMALS** den Private Key committen oder öffentlich teilen
- **NIEMALS** den Private Key in Logs ausgeben
- **IMMER** den Private Key sicher aufbewahren
- **IMMER** separate Keys für Dev und Prod verwenden

## 🐛 Troubleshooting

### "Permission denied (publickey)"

- Prüfe ob der Public Key in `~/.ssh/authorized_keys` ist
- Prüfe ob die Dateiberechtigungen korrekt sind:
  ```bash
  chmod 600 ~/.ssh/id_rsa
  chmod 644 ~/.ssh/id_rsa.pub
  chmod 700 ~/.ssh
  ```

### "Host key verification failed"

- Prüfe ob der Server in `known_hosts` ist
- Oder füge `-o StrictHostKeyChecking=no` hinzu (nur für Tests!)

### Key wird nicht akzeptiert

- Prüfe ob der Public Key in `~/.ssh/authorized_keys` ist:
  ```bash
  cat ~/.ssh/id_rsa.pub >> ~/.ssh/authorized_keys
  chmod 600 ~/.ssh/authorized_keys
  ```

## 📝 Beispiel-Output

### Private Key (für GitHub Secrets)

```
-----BEGIN OPENSSH PRIVATE KEY-----
b3BlbnNzaC1rZXktdjEAAAAABG5vbmUAAAAEbm9uZQAAAAAAAAABAAABlwAAAAdzc2gtcn
NhAAAAAwEAAQAAAYEAyK8v... (weitere Zeilen)
...
-----END OPENSSH PRIVATE KEY-----
```

### Public Key (für authorized_keys)

```
ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAABgQDIry8v... github-actions-payments.mojo
```
