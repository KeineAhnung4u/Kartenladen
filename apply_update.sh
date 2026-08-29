#!/usr/bin/env bash
# ============================================================================
# Kartenladen – Update: Status (Neuware/Normal/Rest), Taskboard, Kategorie-Stats
# ============================================================================
# Was macht dieses Script?
#   1. Legt ein Backup deiner aktuellen app.js / styles.css / index.html an
#      (Ordner: .kartenladen-backup-<timestamp>/)
#   2. Kopiert die neuen, fertig getesteten Dateien aus diesem Update-Paket
#      in dein Projektverzeichnis
#   3. Deine data.json / localStorage-Daten werden NICHT verändert. Die App
#      migriert sie beim nächsten Öffnen automatisch (rückwärtskompatibel).
#
# Verwendung:
#   ./apply_update.sh /pfad/zu/deinem/kartenladen-projekt
#
# Rückgängig machen:
#   ./rollback_update.sh /pfad/zu/deinem/kartenladen-projekt
#   (nutzt automatisch das zuletzt erstellte Backup)
# ============================================================================
set -euo pipefail

TARGET_DIR="${1:-}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [ -z "$TARGET_DIR" ]; then
  echo "Fehler: Bitte Zielverzeichnis angeben."
  echo "Verwendung: ./apply_update.sh /pfad/zu/deinem/kartenladen-projekt"
  exit 1
fi

if [ ! -d "$TARGET_DIR" ]; then
  echo "Fehler: Verzeichnis '$TARGET_DIR' existiert nicht."
  exit 1
fi

if [ ! -f "$TARGET_DIR/app.js" ]; then
  echo "Fehler: '$TARGET_DIR/app.js' nicht gefunden. Bist du sicher, dass das dein Kartenladen-Projektordner ist?"
  exit 1
fi

TIMESTAMP=$(date +%Y%m%d-%H%M%S)
BACKUP_DIR="$TARGET_DIR/.kartenladen-backup-$TIMESTAMP"

echo "→ Erstelle Backup unter: $BACKUP_DIR"
mkdir -p "$BACKUP_DIR"
cp "$TARGET_DIR/app.js" "$BACKUP_DIR/app.js"
cp "$TARGET_DIR/styles.css" "$BACKUP_DIR/styles.css" 2>/dev/null || true
cp "$TARGET_DIR/index.html" "$BACKUP_DIR/index.html" 2>/dev/null || true
echo "  ✓ Backup fertig."

echo "→ Kopiere neue Dateien..."
cp "$SCRIPT_DIR/updated/app.js" "$TARGET_DIR/app.js"
cp "$SCRIPT_DIR/updated/styles.css" "$TARGET_DIR/styles.css"
cp "$SCRIPT_DIR/updated/index.html" "$TARGET_DIR/index.html"
echo "  ✓ app.js, styles.css, index.html aktualisiert."

echo "$BACKUP_DIR" > "$TARGET_DIR/.kartenladen-last-backup"

echo ""
echo "✅ Update angewendet."
echo ""
echo "Neu:"
echo "  • Status pro Artikel (Neuware / Normal / Restware) in Lager & Kasse"
echo "  • Taskboard-Tab (Tab 1): zeigt Artikel, deren Status seit X Wochen"
echo "    nicht aktualisiert wurde (Schwelle einstellbar in Settings)"
echo "  • Statistik: Verkäufe aufgeschlüsselt nach Kategorie"
echo ""
echo "Deine bestehenden Daten (data.json / localStorage) bleiben unverändert"
echo "und werden beim nächsten Laden der App automatisch migriert."
echo ""
echo "Rückgängig machen mit: ./rollback_update.sh \"$TARGET_DIR\""
