#!/bin/bash
# Aktualisiert die Version aus dem neuesten Git-Tag
# Wird automatisch von CI/CD ausgeführt

set -e

VERSION_FILE="public/version.json"
PUBLIC_DIR="public"

# Erstelle public Verzeichnis falls nicht vorhanden
mkdir -p "$PUBLIC_DIR"

# Hole neuesten Tag (suche nach payments.mojo Tags)
LATEST_TAG=$(git describe --tags --abbrev=0 --match "payments.mojo*" 2>/dev/null || echo "")

if [ -z "$LATEST_TAG" ]; then
  # Falls kein spezifischer Tag, versuche allgemeinen Tag
  LATEST_TAG=$(git describe --tags --abbrev=0 2>/dev/null || echo "")
fi

if [ -z "$LATEST_TAG" ]; then
  # Falls kein Tag vorhanden, verwende package.json Version + Git-Hash
  if [ -f "package.json" ]; then
    PKG_VERSION=$(node -p "require('./package.json').version" 2>/dev/null || echo "0.3.0")
    GIT_HASH=$(git rev-parse --short HEAD 2>/dev/null || echo "dev")
    VERSION="v${PKG_VERSION}-${GIT_HASH}"
  else
    VERSION="v0.3.0-dev"
  fi
else
  # Entferne Prefix und füge v hinzu für Konsistenz
  VERSION=$(echo "$LATEST_TAG" | sed 's/^payments.mojo-/v/' | sed 's/^v//')
  VERSION="v${VERSION}"
fi

# Schreibe Version in JSON
cat > "$VERSION_FILE" <<EOF
{
  "version": "${VERSION}",
  "updatedAt": "$(date -u +"%Y-%m-%dT%H:%M:%SZ")"
}
EOF

echo "✅ Version updated: ${VERSION}"
echo "   File: $VERSION_FILE"
