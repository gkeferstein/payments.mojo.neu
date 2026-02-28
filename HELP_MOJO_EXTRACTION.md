# help.mojo - AI-Powered Help Microservice

Das Help-System wurde aus payments.mojo extrahiert und sollte als separater Microservice `help.mojo` betrieben werden.

## Warum ein separater Service?

1. **Unabhängiges Scaling** - AI-Anfragen können unabhängig skaliert werden
2. **Kosten-Transparenz** - OpenAI-Kosten sind klar zugeordnet
3. **Isolierte Dependencies** - `openai` Package nur in help.mojo
4. **Einfachere Updates** - AI-Modell-Updates ohne Backend-Deployment

## Extrahierter Code

Die folgenden Dateien wurden aus `src/api/v1/help/` extrahiert:

```
help.mojo/
├── src/
│   ├── controller/
│   │   └── help.controller.ts
│   ├── services/
│   │   ├── api-action.service.ts
│   │   ├── audit-log.service.ts
│   │   ├── codebase-context.service.ts
│   │   ├── data-query.service.ts
│   │   ├── help-knowledge.service.ts
│   │   ├── pii-filter.service.ts
│   │   └── user-context.service.ts
│   └── routes/
│       └── help.routes.ts
├── package.json
├── Dockerfile
└── README.md
```

## API Endpoints

```
POST /api/v1/help/ask
GET  /api/v1/help/health
```

## Erforderliche Environment Variables

```bash
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o-mini
PAYMENTS_API_URL=https://payments.mojo-institut.de/api/v1
SERVICE_API_KEY=<shared-service-key>
```

## Integration mit payments.mojo

help.mojo kommuniziert mit payments.mojo über den `SERVICE_API_KEY` um:
- Tenant-Statistiken abzurufen
- Order/Invoice-Lookups durchzuführen
- User-Context zu laden

## Setup

1. Neues Repository erstellen: `gkeferstein/help.mojo`
2. Code aus diesem Dokument extrahieren
3. Dependencies: `openai`, `express`, `dotenv`
4. GitHub Actions für CI/CD einrichten
5. In Traefik/Load Balancer integrieren

## Routing (Traefik)

```yaml
# In payments.mojo-institut.de Konfiguration
- "traefik.http.routers.help-api.rule=Host(`payments.mojo-institut.de`) && PathPrefix(`/api/v1/help`)"
- "traefik.http.routers.help-api.service=help-mojo"
- "traefik.http.services.help-mojo.loadbalancer.server.port=3000"
```

## Nächste Schritte

1. [ ] Repository `help.mojo` erstellen
2. [ ] Code migrieren
3. [ ] CI/CD Pipeline aufsetzen
4. [ ] Traefik-Routing konfigurieren
5. [ ] payments.mojo Routes entfernen (bereits erledigt)

