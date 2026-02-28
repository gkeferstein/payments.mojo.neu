#!/bin/bash
# Generiert automatisch einen Changelog aus Git-Commits
# Verwendet Conventional Commits Format für Kategorisierung

set -e

CHANGELOG_FILE="public/changelog.json"
PUBLIC_DIR="public"

# Erstelle public Verzeichnis falls nicht vorhanden
mkdir -p "$PUBLIC_DIR"

# Hole letzten Tag oder verwende letzten 30 Tage
LAST_TAG=$(git describe --tags --abbrev=0 2>/dev/null || echo "")
CURRENT_TAG=$(git describe --tags --exact-match HEAD 2>/dev/null || echo "")

echo "📝 Generating changelog..."
echo "   Last tag: ${LAST_TAG:-'none'}"
echo "   Current tag: ${CURRENT_TAG:-'none'}"

# Wenn kein Tag, dann seit letztem Tag oder letzten 30 Tagen
if [ -z "$LAST_TAG" ]; then
  COMMITS=$(git log --pretty=format:"%H|%s|%an|%ad" --date=iso --since="30 days ago" --no-merges -- . 2>/dev/null || echo "")
else
  COMMITS=$(git log ${LAST_TAG}..HEAD --pretty=format:"%H|%s|%an|%ad" --date=iso --no-merges -- . 2>/dev/null || echo "")
fi

# Parse commits und generiere JSON
echo "[" > "$CHANGELOG_FILE"
FIRST=true
ENTRY_COUNT=0

while IFS='|' read -r hash subject author date; do
  # Skip empty lines
  [ -z "$hash" ] && continue
  
  if [ "$FIRST" = false ]; then
    echo "," >> "$CHANGELOG_FILE"
  fi
  FIRST=false
  ENTRY_COUNT=$((ENTRY_COUNT + 1))
  
  # Kategorisiere nach Conventional Commits
  TYPE="other"
  if [[ "$subject" =~ ^(feat|feature)(\(.+\))?: ]]; then 
    TYPE="feature"
  elif [[ "$subject" =~ ^(fix|bugfix)(\(.+\))?: ]]; then 
    TYPE="fix"
  elif [[ "$subject" =~ ^(refactor|perf|chore|improve)(\(.+\))?: ]]; then 
    TYPE="improvement"
  elif [[ "$subject" =~ ^(docs|doc)(\(.+\))?: ]]; then 
    TYPE="documentation"
  fi
  
  # Entferne Prefix und Scope
  CLEAN_SUBJECT=$(echo "$subject" | sed -E 's/^(feat|feature|fix|bugfix|refactor|perf|chore|improve|docs|doc)(\([^)]+\))?:\s*//')
  
  # Escape JSON special characters
  CLEAN_SUBJECT=$(echo "$CLEAN_SUBJECT" | sed 's/"/\\"/g')
  AUTHOR=$(echo "$author" | sed 's/"/\\"/g')
  
  cat >> "$CHANGELOG_FILE" <<EOF
  {
    "id": "${hash:0:7}",
    "hash": "$hash",
    "type": "$TYPE",
    "subject": "$CLEAN_SUBJECT",
    "author": "$AUTHOR",
    "date": "$date"
  }
EOF
done <<< "$COMMITS"

# Falls keine Commits gefunden, füge Platzhalter hinzu
if [ "$ENTRY_COUNT" -eq 0 ]; then
  cat >> "$CHANGELOG_FILE" <<EOF
  {
    "id": "initial",
    "hash": "0000000",
    "type": "feature",
    "subject": "Initial Release - MOJO Payments Dashboard",
    "author": "MOJO Team",
    "date": "$(date -u +"%Y-%m-%d %H:%M:%S %z")"
  }
EOF
  ENTRY_COUNT=1
fi

echo "]" >> "$CHANGELOG_FILE"

echo "✅ Changelog generated: $ENTRY_COUNT entries"
echo "   File: $CHANGELOG_FILE"
