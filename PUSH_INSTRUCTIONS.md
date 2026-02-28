# Repository-Push Anleitung

## ✅ Status

- **Backend:** ✅ Gepusht nach `payments.mojo` (main branch)
- **Frontend:** ⏳ Muss als `payments.mojo.frontend` gepusht werden
- **Help:** ⏳ Muss als `help.mojo` erstellt werden

---

## Schritt 1: GitHub Repositories erstellen

Erstelle die folgenden Repositories auf GitHub:

1. **payments.mojo** (oder umbenennen von payments.mojo)
   - URL: `https://github.com/gkeferstein/payments.mojo`

2. **payments.mojo.frontend**
   - URL: `https://github.com/gkeferstein/payments.mojo.frontend`

3. **help.mojo**
   - URL: `https://github.com/gkeferstein/help.mojo`

---

## Schritt 2: Backend Repository umbenennen/duplizieren

### Option A: Repository umbenennen (empfohlen)
```bash
# Auf GitHub: Settings → General → Repository name ändern
# Dann lokal:
cd /Users/g/MOJO/payments.mojo
git remote set-url origin https://github.com/gkeferstein/payments.mojo.git
git push -u origin main
```

### Option B: Neues Repository erstellen und Code pushen
```bash
cd /Users/g/MOJO/payments.mojo
git remote add backend https://github.com/gkeferstein/payments.mojo.git
git push -u backend main
```

---

## Schritt 3: Frontend Repository pushen

```bash
cd /Users/g/MOJO/payments.mojo/order-hub-admin

# Package.json aktualisieren (Name ändern)
# Dann:
git remote set-url origin https://github.com/gkeferstein/payments.mojo.frontend.git
# ODER wenn noch kein Remote:
git remote add origin https://github.com/gkeferstein/payments.mojo.frontend.git

git push -u origin main
```

**Wichtig:** Frontend `package.json` sollte `"name": "payments-mojo-frontend"` haben.

---

## Schritt 4: Help Repository erstellen

```bash
# Neues Verzeichnis erstellen
cd /Users/g/MOJO
mkdir help.mojo
cd help.mojo

# Git initialisieren
git init

# Code aus HELP_MOJO_EXTRACTION.md migrieren
# (Siehe HELP_MOJO_EXTRACTION.md für Details)

# Erste Commit
git add .
git commit -m "Initial commit: help.mojo microservice"

# Remote hinzufügen und pushen
git remote add origin https://github.com/gkeferstein/help.mojo.git
git push -u origin main
```

---

## Schnell-Befehle (nach Repository-Erstellung)

```bash
# Backend
cd /Users/g/MOJO/payments.mojo
git remote set-url origin https://github.com/gkeferstein/payments.mojo.git
git push -u origin main

# Frontend
cd /Users/g/MOJO/payments.mojo/order-hub-admin
git remote set-url origin https://github.com/gkeferstein/payments.mojo.frontend.git
git push -u origin main

# Help (nach Code-Migration)
cd /Users/g/MOJO/help.mojo
git remote add origin https://github.com/gkeferstein/help.mojo.git
git push -u origin main
```

---

## Aktueller Stand

✅ **Backend-Änderungen:** Gepusht nach `payments.mojo` (main)
- Alle Vereinfachungen sind committed
- 146 Dateien geändert, 13.622 Zeilen gelöscht, 1.709 Zeilen hinzugefügt

⏳ **Nächste Schritte:**
1. GitHub Repositories erstellen
2. Remotes setzen
3. Code pushen

