# Kartenladen Update: Status, Taskboard, Kategorie-Statistik

## Was ist neu?

1. **Status pro Artikel** — `Neuware` / `Normal` / `Restware`, manuell einstellbar
   per Dropdown in Lager & sichtbar in Kasse. Kein Automatismus (wie besprochen).
2. **Taskboard (neuer Tab 1)** — zeigt alle Artikel, deren Status seit X Wochen
   nicht geändert wurde. Schwelle einstellbar unter Settings (Standard: 4 Wochen).
   Status direkt aus dem Taskboard heraus änderbar.
3. **Statistik nach Kategorie** — neue Karte in der Statistik-Ansicht: wie viele
   Singles/Sealed/Merch verkauft, inkl. Umsatz pro Kategorie.

Nicht enthalten (laut Absprache): Benachrichtigungen, Spectator Mode, Versand/
Kleinanzeigen — kommen erst, wenn ihr das wollt.

## Installation

```bash
./apply_update.sh /pfad/zu/deinem/kartenladen-projekt
```

Das Script:
- sichert automatisch deine aktuellen `app.js` / `styles.css` / `index.html`
  in einem Zeitstempel-Ordner (`.kartenladen-backup-<datum>/`)
- kopiert die neuen, getesteten Dateien rüber
- rührt deine `data.json` / `localStorage`-Daten **nicht** an — die App
  migriert sie automatisch und rückwärtskompatibel beim nächsten Öffnen

## Rückgängig machen

```bash
./rollback_update.sh /pfad/zu/deinem/kartenladen-projekt
```

Stellt exakt den vorherigen Stand wieder her (per Backup). Getestet: Rollback
liefert byte-identische Dateien zum Ausgangszustand zurück.

Falls die App zwischenzeitlich mit dem neuen Schema gelaufen ist, hat deine
Datendatei zusätzliche Felder (`status`, `statusUpdatedAt`, `schemaVersion`,
`settings`). Das ist unschädlich — die alte App-Version ignoriert unbekannte
Felder einfach.

## Alternative: Patch-Datei

Falls du lieber mit `git apply` arbeitest:
```bash
cd dein-projekt
git apply /pfad/zu/kartenladen-feature-update.patch
# rückgängig:
git apply -R /pfad/zu/kartenladen-feature-update.patch
```

## Tests

Zwei automatisierte Test-Suiten sind beigelegt (brauchen `node` + `npm install jsdom`):

- `test_harness.js` — 29 Tests der reinen Logik (Migration, Taskboard-Filter,
  Statuswechsel, Kategorie-Statistik, alle Views rendern fehlerfrei)
- `jsdom_smoke_test.js` — 9 Tests in einer echten Browser-DOM-Umgebung
  (App-Boot, Tab-Klicks, Statuswechsel per Klick, Keyboard-Shortcuts,
  localStorage-Migration)

```bash
npm install jsdom
node test_harness.js
node jsdom_smoke_test.js
```

Alle 38 Tests bestehen aktuell.

## Sonstiges

Beim Code-Review ist aufgefallen: Die Buttons nutzen im Code die Klassen
`btn-gold` / `btn-red`, in `styles.css` sind aber nur `.btn-primary` /
`.btn-danger` definiert (nicht Teil dieses Updates, existierte schon vorher).
Sag Bescheid, falls das gefixt werden soll — hab's absichtlich nicht mit
reingemischt, um dieses Update fokussiert zu halten.
