#!/usr/bin/env bash
# ============================================================================
# Kartenladen – Update rückgängig machen
# ============================================================================
# Stellt app.js / styles.css / index.html aus dem zuletzt von apply_update.sh
# erstellten Backup wieder her.
#
# Verwendung:
#   ./rollback_update.sh /pfad/zu/deinem/kartenladen-projekt
#
# Optional: bestimmtes Backup angeben statt des letzten:
#   ./rollback_update.sh /pfad/zu/deinem/kartenladen-projekt /pfad/zum/.kartenladen-backup-20260829-171500
# ============================================================================
set -euo pipefail

TARGET_DIR="${1:-}"
BACKUP_DIR="${2:-}"

if [ -z "$TARGET_DIR" ]; then
  echo "Fehler: Bitte Zielverzeichnis angeben."
  echo "Verwendung: ./rollback_update.sh /pfad/zu/deinem/kartenladen-projekt"
  exit 1
fi

if [ -z "$BACKUP_DIR" ]; then
  if [ ! -f "$TARGET_DIR/.kartenladen-last-backup" ]; then
    echo "Fehler: Kein automatisches Backup gefunden (.kartenladen-last-backup fehlt)."
    echo "Gib den Backup-Ordner explizit an: ./rollback_update.sh $TARGET_DIR /pfad/zum/backup"
    exit 1
  fi
  BACKUP_DIR=$(cat "$TARGET_DIR/.kartenladen-last-backup")
fi

if [ ! -d "$BACKUP_DIR" ]; then
  echo "Fehler: Backup-Ordner '$BACKUP_DIR' existiert nicht (mehr)."
  exit 1
fi

echo "→ Stelle Dateien aus Backup wieder her: $BACKUP_DIR"
cp "$BACKUP_DIR/app.js" "$TARGET_DIR/app.js"
[ -f "$BACKUP_DIR/styles.css" ] && cp "$BACKUP_DIR/styles.css" "$TARGET_DIR/styles.css"
[ -f "$BACKUP_DIR/index.html" ] && cp "$BACKUP_DIR/index.html" "$TARGET_DIR/index.html"

echo "✅ Rollback abgeschlossen. Alter Stand wiederhergestellt."
echo ""
echo "Hinweis: Falls die App zwischenzeitlich schon mit dem neuen Schema"
echo "(status-Feld etc.) gelaufen ist, enthält deine data.json/localStorage"
echo "zusätzliche Felder. Das ist unschädlich – die alte App-Version ignoriert"
echo "diese Felder einfach und funktioniert normal weiter."
