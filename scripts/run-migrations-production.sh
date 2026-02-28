#!/bin/bash
# Script zum Ausführen der Datenbank-Migrationen auf dem Production-Server

set -euo pipefail

echo "=========================================="
echo "Database Migrations - Production"
echo "=========================================="
echo ""

CONTAINER_NAME="payments-backend-prod"

# 1. Prüfe ob Container läuft
if ! docker ps --format '{{.Names}}' | grep -q "^${CONTAINER_NAME}$"; then
  echo "❌ Backend Container läuft NICHT!"
  echo "   Bitte starte den Container zuerst:"
  echo "   docker-compose -f docker-compose.production.yml up -d backend"
  exit 1
fi

echo "✅ Backend Container läuft: ${CONTAINER_NAME}"
echo ""

# 2. Prüfe ob Migrationen-Verzeichnis existiert
echo "2. Prüfe Migrationen-Verzeichnis:"
echo "----------------------------------"
if docker exec "${CONTAINER_NAME}" test -d "/app/dist/infrastructure/database/migrations"; then
  echo "✅ Migrationen-Verzeichnis gefunden"
  MIGRATION_COUNT=$(docker exec "${CONTAINER_NAME}" find /app/dist/infrastructure/database/migrations -name "*.js" -type f | wc -l)
  echo "   Anzahl Migrationen: ${MIGRATION_COUNT}"
else
  echo "❌ Migrationen-Verzeichnis nicht gefunden!"
  echo "   Stelle sicher, dass der Code kompiliert wurde (npm run build)"
  exit 1
fi
echo ""

# 3. Prüfe Datenbank-Verbindung
echo "3. Prüfe Datenbank-Verbindung:"
echo "------------------------------"
docker exec "${CONTAINER_NAME}" node -e "
  try {
    const db = require('./dist/infrastructure/database/connection').db;
    db.raw('SELECT 1 as test')
      .then(() => {
        console.log('✅ Datenbank-Verbindung erfolgreich');
        process.exit(0);
      })
      .catch(e => {
        console.log('❌ Datenbank-Verbindung fehlgeschlagen:', e.message);
        process.exit(1);
      });
  } catch (e) {
    console.log('❌ Fehler beim Laden des DB-Moduls:', e.message);
    process.exit(1);
  }
" 2>&1 || {
  echo "❌ Datenbank-Verbindung fehlgeschlagen!"
  exit 1
}
echo ""

# 4. Prüfe Migration-Status (vorher)
echo "4. Migration-Status (vorher):"
echo "-----------------------------"
docker exec "${CONTAINER_NAME}" npm run migrate:status 2>&1 | head -20 || echo "   Konnte Status nicht prüfen (möglicherweise keine Migrationen ausgeführt)"
echo ""

# 5. Führe Migrationen aus
echo "5. Führe Migrationen aus:"
echo "-------------------------"
echo "   Dies kann einige Minuten dauern..."
docker exec "${CONTAINER_NAME}" npm run migrate 2>&1 || {
  echo ""
  echo "❌ Migrationen fehlgeschlagen!"
  echo ""
  echo "💡 Tipp: Prüfe die Logs für Details:"
  echo "   docker logs ${CONTAINER_NAME} --tail 50"
  exit 1
}
echo ""

# 6. Prüfe Migration-Status (nachher)
echo "6. Migration-Status (nachher):"
echo "------------------------------"
docker exec "${CONTAINER_NAME}" npm run migrate:status 2>&1 | head -20 || echo "   Konnte Status nicht prüfen"
echo ""

# 7. Teste ob Tabellen existieren
echo "7. Teste ob Tabellen existieren:"
echo "--------------------------------"
docker exec "${CONTAINER_NAME}" node -e "
  const db = require('./dist/infrastructure/database/connection').db;
  Promise.all([
    db.raw(\"SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'tenants')\"),
    db.raw(\"SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'orders')\"),
    db.raw(\"SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'customers')\"),
  ])
    .then(results => {
      const tenants = results[0].rows[0].exists;
      const orders = results[1].rows[0].exists;
      const customers = results[2].rows[0].exists;
      console.log('   tenants: ' + (tenants ? '✅' : '❌'));
      console.log('   orders: ' + (orders ? '✅' : '❌'));
      console.log('   customers: ' + (customers ? '✅' : '❌'));
      if (tenants && orders && customers) {
        console.log('\\n✅ Alle kritischen Tabellen existieren!');
        process.exit(0);
      } else {
        console.log('\\n❌ Einige Tabellen fehlen noch!');
        process.exit(1);
      }
    })
    .catch(e => {
      console.log('❌ Fehler beim Prüfen der Tabellen:', e.message);
      process.exit(1);
    });
" 2>&1 || {
  echo "❌ Tabellen-Prüfung fehlgeschlagen!"
  exit 1
}
echo ""

echo "=========================================="
echo "Migrationen erfolgreich ausgeführt!"
echo "=========================================="
echo ""
echo "💡 Nächste Schritte:"
echo "   1. Prüfe ob die API jetzt funktioniert"
echo "   2. Falls nötig, Demo-Daten erstellen:"
echo "      docker exec ${CONTAINER_NAME} npm run create-demo-data <tenant-id>"

