# Deployment-URLs - Payments.MOJO

## 🌐 Übersicht

Dieses Dokument beschreibt die erreichbaren URLs für Development und Production Environment.

## 🔧 Development Environment

**Server**: 116.203.109.90 (dev.mojo-institut.de)  
**Deployment**: Manuell  
**Nginx Config**: `nginx-proxy/conf.d/dev.mojo-institut.de.conf`

### URLs

- **Frontend (Admin Dashboard)**: `https://dev.mojo-institut.de/payments.mojo/`
- **API**: `https://dev.mojo-institut.de/payments.mojo/api/`
- **Health Check**: `https://dev.mojo-institut.de/payments.mojo/health`

### Besonderheiten

- Verwendet den **Sub-Pfad** `/payments.mojo/` auf der Development-Domain
- Alle Requests werden mit dem `/payments.mojo/` Prefix geroutet
- Nginx entfernt den Prefix vor dem Weiterleiten an Backend/Frontend

### Beispiel-Requests

```bash
# Frontend aufrufen
curl https://dev.mojo-institut.de/payments.mojo/

# API-Endpunkt aufrufen
curl -H "Authorization: Bearer YOUR_API_KEY" \
  https://dev.mojo-institut.de/payments.mojo/api/v1/orders

# Health Check
curl https://dev.mojo-institut.de/payments.mojo/health
```

---

## 🚀 Production Environment

**Server**: Wird über GitHub Secrets konfiguriert (`DEPLOY_SERVER`)  
**Deployment**: Automatisch über GitHub Actions CI/CD Pipeline  
**Trigger**: Push auf `main` Branch  
**Nginx Config**: `nginx-proxy/conf.d/payments.mojo-institut.de.conf.ssl`

### URLs

- **Frontend (Admin Dashboard)**: `https://payments.mojo-institut.de/`
- **API**: `https://payments.mojo-institut.de/api/`
- **Health Check**: `https://payments.mojo-institut.de/health`

### Besonderheiten

- **Kein Sub-Pfad** - läuft direkt auf der Root-Domain
- Alle Requests werden direkt ohne Prefix geroutet
- Strikte Security Headers (HSTS, etc.)
- SSL-Zertifikat über Let's Encrypt

### Beispiel-Requests

```bash
# Frontend aufrufen
curl https://payments.mojo-institut.de/

# API-Endpunkt aufrufen
curl -H "Authorization: Bearer YOUR_API_KEY" \
  https://payments.mojo-institut.de/api/v1/orders

# Health Check
curl https://payments.mojo-institut.de/health
```

---

## 🔄 Unterschiede zwischen Development und Production

| Aspekt | Development | Production |
|--------|-------------|------------|
| **Domain** | `dev.mojo-institut.de` | `payments.mojo-institut.de` |
| **Sub-Pfad** | ✅ `/payments.mojo/` | ❌ Kein Sub-Pfad |
| **Frontend URL** | `.../payments.mojo/` | `.../` (Root) |
| **API URL** | `.../payments.mojo/api/` | `.../api/` |
| **Deployment** | Manuell | Automatisch (CI/CD) |
| **Security Headers** | Weniger strikt | Strikte Headers (HSTS) |
| **SSL** | Let's Encrypt (optional) | Let's Encrypt (Pflicht) |

---

## 📋 Nginx-Konfiguration

### Development

Die Development-Konfiguration (`nginx-proxy/conf.d/dev.mojo-institut.de.conf`) routet:
- `/payments.mojo/api/` → Backend (Prefix wird entfernt: `/api/`)
- `/payments.mojo/` → Frontend (Prefix wird entfernt: `/`)
- `/payments.mojo/health` → Backend Health Check

### Production

Die Production-Konfiguration (`nginx-proxy/conf.d/payments.mojo-institut.de.conf.ssl`) routet:
- `/api/` → Backend (direkt)
- `/` → Frontend (direkt)
- `/health` → Backend Health Check

---

## 🔍 Verifikation

### Development prüfen

```bash
# Health Check
curl https://dev.mojo-institut.de/payments.mojo/health

# Frontend erreichbar?
curl -I https://dev.mojo-institut.de/payments.mojo/

# API erreichbar?
curl -I https://dev.mojo-institut.de/payments.mojo/api/v1/health
```

### Production prüfen

```bash
# Health Check
curl https://payments.mojo-institut.de/health

# Frontend erreichbar?
curl -I https://payments.mojo-institut.de/

# API erreichbar?
curl -I https://payments.mojo-institut.de/api/v1/health
```

---

## 📝 Weitere Informationen

- **Deployment-Details**: Siehe [.github/DEPLOYMENT.md](.github/DEPLOYMENT.md)
- **CI/CD Pipeline**: Siehe [.github/workflows/ci-cd.yml](.github/workflows/ci-cd.yml)
- **Nginx-Konfigurationen**: Siehe `nginx-proxy/conf.d/`

---

**Letzte Aktualisierung**: 2024-12-13

