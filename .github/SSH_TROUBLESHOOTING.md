# SSH Authentication Troubleshooting

## 🔴 Problem: "ssh: unable to authenticate, attempted methods [none publickey]"

Dieser Fehler tritt auf, wenn der SSH Private Key in GitHub Secrets nicht korrekt gesetzt ist.

## ✅ Lösungsschritte

### 1. Private Key vom Production-Server abrufen

```bash
# Auf Production-Server einloggen
ssh root@<PRODUCTION_SERVER_IP>

# Zeige den Private Key an
cat ~/.ssh/github_actions_deploy
```

**WICHTIG**: Kopiere den **kompletten** Key inklusive:
- `-----BEGIN OPENSSH PRIVATE KEY-----`
- Alle Zeilen dazwischen
- `-----END OPENSSH PRIVATE KEY-----`

### 2. GitHub Secret aktualisieren

1. Gehe zu: `https://github.com/gkeferstein/payments.mojo/settings/secrets/actions`
2. Finde das Secret `SSH_PRIVATE_KEY`
3. Klicke auf "Update"
4. **Lösche den alten Wert komplett**
5. **Füge den neuen Key ein** (aus Schritt 1)
   - Stelle sicher, dass **alle Zeilen** kopiert wurden
   - Keine zusätzlichen Leerzeichen am Anfang/Ende
   - Keine fehlenden Zeilenumbrüche
6. Klicke auf "Update secret"

### 3. Häufige Fehler

#### ❌ Falsch: Key ohne BEGIN/END Marker
```
b3BlbnNzaC1rZXktdjEAAAAABG5vbmUAAAAEbm9uZQAAAAAAAAABAAAAMwAAAAtzc2gtZW...
```

#### ✅ Richtig: Key mit vollständigen Markern
```
-----BEGIN OPENSSH PRIVATE KEY-----
b3BlbnNzaC1rZXktdjEAAAAABG5vbmUAAAAEbm9uZQAAAAAAAAABAAAAMwAAAAtzc2gtZW
...
-----END OPENSSH PRIVATE KEY-----
```

#### ❌ Falsch: Key mit zusätzlichen Leerzeichen
```
  -----BEGIN OPENSSH PRIVATE KEY-----
  ...
  -----END OPENSSH PRIVATE KEY-----
```

#### ✅ Richtig: Key ohne führende Leerzeichen
```
-----BEGIN OPENSSH PRIVATE KEY-----
...
-----END OPENSSH PRIVATE KEY-----
```

### 4. Testen

Nach dem Update des Secrets:
1. Push einen neuen Commit (oder triggere die Pipeline manuell)
2. Prüfe die GitHub Actions Logs
3. Der Fehler sollte verschwunden sein

## 🔍 Debugging

Falls das Problem weiterhin besteht:

### Prüfe Public Key auf Server

```bash
# Auf Production-Server
cat ~/.ssh/github_actions_deploy.pub
```

### Prüfe authorized_keys

```bash
# Auf Production-Server
grep "github-actions" ~/.ssh/authorized_keys
```

Der Public Key sollte in `authorized_keys` vorhanden sein.

### Prüfe Key-Berechtigungen

```bash
# Auf Production-Server
chmod 600 ~/.ssh/github_actions_deploy
chmod 644 ~/.ssh/github_actions_deploy.pub
chmod 600 ~/.ssh/authorized_keys
chmod 700 ~/.ssh
```

## 📝 Aktueller Private Key (Production Server)

Falls du den Key neu generieren musst:

```bash
# Auf Production-Server
ssh-keygen -t ed25519 -C "github-actions-payments.mojo" -f ~/.ssh/github_actions_deploy -N ""

# Public Key zu authorized_keys hinzufügen
cat ~/.ssh/github_actions_deploy.pub >> ~/.ssh/authorized_keys
chmod 600 ~/.ssh/authorized_keys

# Private Key anzeigen (für GitHub Secrets)
cat ~/.ssh/github_actions_deploy
```

