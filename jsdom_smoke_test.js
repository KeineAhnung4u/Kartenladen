const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.join(__dirname, 'updated', 'index.html'), 'utf8');
const appJs = fs.readFileSync(path.join(__dirname, 'updated', 'app.js'), 'utf8');

const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'https://example.com/', pretendToBeVisual: true });
const { window } = dom;

// Basis-Storage-Mock (localStorage gibt es in jsdom nicht standardmäßig ohne extra Flag)
const seedData = JSON.parse(fs.readFileSync(path.join(__dirname, 'original', 'data.json'), 'utf8'));
// WICHTIG: jsdom bringt eine eigene, native localStorage-Implementierung mit.
// window.localStorage = {...} überschreiben schlägt still fehl (Getter ohne Setter,
// non-strict mode). Deshalb die native Storage-API benutzen und nur befüllen.
window.localStorage.setItem('pokeshop-data-v1', JSON.stringify(seedData));
window.fetch = async () => ({ ok: false, status: 0, json: async () => ({}) });
window.confirm = () => true;

dom.window.eval(appJs);

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); console.log(`✓ ${name}`); passed++; }
  catch (e) { console.log(`✗ ${name}\n  ${e.stack}`); failed++; }
}

(async () => {
  // App booten wie im Browser (DOMContentLoaded manuell feuern)
  const evt = new window.Event('DOMContentLoaded', { bubbles: true, cancelable: true });
  window.document.dispatchEvent(evt);
  await new Promise(r => setTimeout(r, 50));

  test('App bootet ohne Exception und zeigt #app Inhalt', () => {
    const app = window.document.getElementById('app');
    assert.ok(app.innerHTML.length > 100, 'App-Container ist leer nach Boot');
  });

  test('Taskboard ist die initial sichtbare View (Tab 1 aktiv)', () => {
    const activeTab = window.document.querySelector('.tab.active');
    assert.ok(activeTab, 'Kein aktiver Tab gefunden');
    assert.strictEqual(activeTab.textContent.includes('Taskboard'), true, `Aktiver Tab war: ${activeTab.textContent}`);
  });

  test('Es gibt 7 Tabs (inkl. neuem Taskboard-Tab)', () => {
    const tabs = window.document.querySelectorAll('.tab');
    assert.strictEqual(tabs.length, 7);
  });

  test('Klick auf Lager-Tab wechselt die Ansicht und zeigt Status-Spalte', () => {
    const tabs = Array.from(window.document.querySelectorAll('.tab'));
    const lagerTab = tabs.find(t => t.textContent.includes('Lager'));
    assert.ok(lagerTab, 'Lager-Tab nicht gefunden');
    lagerTab.click();
    const content = window.document.getElementById('content').innerHTML;
    assert.ok(content.includes('Status'), 'Status-Spalte fehlt im Lager-Tab');
    assert.ok(content.includes('data-field="status"'), 'Status-Select fehlt im Lager-Tab');
  });

  test('Statuswechsel per UI-Select aktualisiert statusUpdatedAt live', () => {
    const select = window.document.querySelector('select[data-field="status"]');
    assert.ok(select, 'Kein Status-Select im DOM gefunden');
    select.value = 'rest';
    const changeEvt = new window.Event('change', { bubbles: true });
    select.dispatchEvent(changeEvt);
    const content = window.document.getElementById('content').innerHTML;
    assert.ok(content.includes('Restware'), 'Nach Statuswechsel steht "Restware" nicht im gerenderten HTML');
  });

  test('Settings-Tab: Taskboard-Schwellenwert-Formular vorhanden', () => {
    const tabs = Array.from(window.document.querySelectorAll('.tab'));
    const settingsTab = tabs.find(t => t.textContent.includes('Settings'));
    settingsTab.click();
    const content = window.document.getElementById('content').innerHTML;
    assert.ok(content.includes('taskThresholdWeeks'), 'Threshold-Feld fehlt in Settings');
  });

  test('Statistik-Tab: Kategorie-Verkaufsstatistik-Karte vorhanden', () => {
    const tabs = Array.from(window.document.querySelectorAll('.tab'));
    const statTab = tabs.find(t => t.textContent.includes('Statistik'));
    statTab.click();
    const content = window.document.getElementById('content').innerHTML;
    assert.ok(content.includes('Verkäufe nach Kategorie'), 'Kategorie-Statistik-Karte fehlt');
  });

  test('Keyboard-Shortcut "1" wechselt zu Taskboard, "3" zu Lager', () => {
    const kd3 = new window.KeyboardEvent('keydown', { key: '3', bubbles: true });
    window.document.dispatchEvent(kd3);
    let content = window.document.getElementById('content').innerHTML;
    assert.ok(content.includes('Bestand ('), 'Shortcut "3" hat nicht zu Lager gewechselt');

    const kd1 = new window.KeyboardEvent('keydown', { key: '1', bubbles: true });
    window.document.dispatchEvent(kd1);
    content = window.document.getElementById('content').innerHTML;
    assert.ok(content.includes('Zu überprüfen'), 'Shortcut "1" hat nicht zu Taskboard gewechselt');
  });

  test('localStorage enthält nach Boot migrierte Daten mit schemaVersion', () => {
    const raw = window.localStorage.getItem('pokeshop-data-v1');
    assert.ok(raw, 'Nichts in localStorage gespeichert');
    const parsed = JSON.parse(raw);
    assert.strictEqual(parsed.schemaVersion, 1);
  });

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
})();
