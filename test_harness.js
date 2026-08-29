// Minimaler Browser-Stub, damit app.js (das für den Browser geschrieben ist)
// unverändert in Node geladen und getestet werden kann.
const assert = require('assert');
const fs = require('fs');
const path = require('path');

function makeStorage() {
  let store = {};
  return {
    getItem: k => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: k => { delete store[k]; },
    _dump: () => store
  };
}

function makeFakeElement() {
  return {
    classList: { add() {}, remove() {}, contains: () => false },
    addEventListener() {},
    querySelectorAll: () => [],
    querySelector: () => null,
    appendChild() {},
    click() {},
    remove() {},
    style: {},
    dataset: {},
    set innerHTML(v) { this._html = v; },
    get innerHTML() { return this._html || ''; },
    set textContent(v) { this._text = v; },
    get textContent() { return this._text || ''; },
    setAttribute() {},
    focus() {},
    setSelectionRange() {}
  };
}

global.localStorage = makeStorage();
global.document = {
  getElementById: (id) => makeFakeElement(),
  querySelectorAll: () => [],
  querySelector: () => null,
  addEventListener: () => {},
  activeElement: null,
  createElement: () => makeFakeElement(),
  body: makeFakeElement()
};
global.window = { location: { search: '', pathname: '/' }, history: { replaceState() {} } };
global.URLSearchParams = function () { return { get: () => null }; };
global.fetch = async () => ({ ok: false, status: 0, json: async () => ({}) });
global.AbortController = function () { this.signal = {}; this.abort = () => {}; };
global.confirm = () => true;
global.requestAnimationFrame = (fn) => fn();

const code = fs.readFileSync(path.join(__dirname, 'updated', 'app.js'), 'utf8');
// DOMContentLoaded-Listener nicht wirklich feuern; wir rufen Funktionen direkt auf.
const patched = code.replace(
  "document.addEventListener('DOMContentLoaded', async () => {",
  "global.__boot = async () => {"
).replace(/\n\}\);\s*$/, '\n};\n');

const vm = require('vm');
const context = { ...global, console, module: {}, exports: {} };
vm.createContext(context);
vm.runInContext(patched + '\nglobal.__exports = { state: () => state, load, save, migrateState, weeksSince, daysSince, getTaskItems, salesByCategory, statTotals, updateItemField, addItem: (f)=>addItem(f), checkout, addToCart, STATUS_ORDER, STATUS_LABELS, VIEWS, uid, todayStr, render, setView: (v) => { view = v; }, renderTaskboard, renderKasse, renderLager, renderAnkauf, renderStatistik, renderPreise, renderSettings };', context);

const api = global.__exports;

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); console.log(`✓ ${name}`); passed++; }
  catch (e) { console.log(`✗ ${name}\n  ${e.message}`); failed++; }
}

// ---- TEST 1: Migration von altem Datensatz (ohne status-Feld) ----
(function () {
  const oldData = JSON.parse(fs.readFileSync(path.join(__dirname, 'original', 'data.json'), 'utf8'));
  global.localStorage.setItem('pokeshop-data-v1', JSON.stringify(oldData));
})();

(async () => {
  await api.load();
  const state = api.state();

  test('Migration: alle Items haben nach Migration einen gültigen status', () => {
    state.items.forEach(i => assert.ok(api.STATUS_ORDER.includes(i.status), `Item ${i.name} hat status=${i.status}`));
  });

  test('Migration: alle Items haben statusUpdatedAt gesetzt', () => {
    state.items.forEach(i => assert.ok(!!i.statusUpdatedAt, `Item ${i.name} hat kein statusUpdatedAt`));
  });

  test('Migration: schemaVersion wurde gesetzt', () => {
    assert.strictEqual(state.schemaVersion, 1);
  });

  test('Migration: settings.taskThresholdWeeks default = 4', () => {
    assert.strictEqual(state.settings.taskThresholdWeeks, 4);
  });

  test('Migration: bestehende Item-Daten (name/qty/preis) bleiben unverändert', () => {
    const orig = JSON.parse(fs.readFileSync(path.join(__dirname, 'original', 'data.json'), 'utf8'));
    orig.items.forEach(origItem => {
      const migrated = state.items.find(i => i.id === origItem.id);
      assert.ok(migrated, `Item ${origItem.id} verloren gegangen!`);
      assert.strictEqual(migrated.name, origItem.name);
      assert.strictEqual(migrated.qty, origItem.qty);
      assert.strictEqual(migrated.buyPrice, origItem.buyPrice);
      assert.strictEqual(migrated.sellPrice, origItem.sellPrice);
    });
  });

  test('Migration: Anzahl Items/Sales/Purchases unverändert (keine Datenverluste)', () => {
    const orig = JSON.parse(fs.readFileSync(path.join(__dirname, 'original', 'data.json'), 'utf8'));
    assert.strictEqual(state.items.length, orig.items.length);
    assert.strictEqual(state.sales.length, orig.sales.length);
    assert.strictEqual(state.purchases.length, orig.purchases.length);
  });

  test('Migration ist idempotent (zweiter Lauf ändert nichts mehr)', () => {
    const changed = api.migrateState();
    assert.strictEqual(changed, false);
  });

  // ---- TEST 2: weeksSince / daysSince ----
  test('daysSince: heute = 0 Tage', () => {
    assert.strictEqual(api.daysSince(api.todayStr()), 0);
  });

  test('weeksSince: Datum vor 28 Tagen = 4 Wochen', () => {
    const d = new Date();
    d.setDate(d.getDate() - 28);
    const dateStr = d.toISOString().slice(0, 10);
    assert.strictEqual(api.weeksSince(dateStr), 4);
  });

  test('weeksSince: fehlendes Datum = Infinity', () => {
    assert.strictEqual(api.weeksSince(null), Infinity);
    assert.strictEqual(api.weeksSince(''), Infinity);
  });

  // ---- TEST 3: Taskboard-Filterlogik ----
  test('getTaskItems: Item mit altem statusUpdatedAt taucht bei threshold=4 auf', () => {
    const state = api.state();
    const testItem = state.items[0];
    const old = new Date();
    old.setDate(old.getDate() - 40); // ~5.7 Wochen
    testItem.statusUpdatedAt = old.toISOString().slice(0, 10);
    const tasks = api.getTaskItems(4);
    assert.ok(tasks.find(t => t.id === testItem.id), 'Altes Item nicht im Taskboard gefunden');
  });

  test('getTaskItems: frisch aktualisiertes Item taucht NICHT auf', () => {
    const state = api.state();
    const testItem = state.items[0];
    testItem.statusUpdatedAt = api.todayStr();
    const tasks = api.getTaskItems(4);
    assert.ok(!tasks.find(t => t.id === testItem.id), 'Frisches Item fälschlich im Taskboard');
  });

  test('getTaskItems: höherer threshold reduziert Trefferzahl (monoton)', () => {
    const low = api.getTaskItems(1).length;
    const high = api.getTaskItems(20).length;
    assert.ok(high <= low, `Erwartet high<=low, war high=${high} low=${low}`);
  });

  // ---- TEST 4: updateItemField für status ----
  test('updateItemField("status", ...) aktualisiert status + statusUpdatedAt', () => {
    const state = api.state();
    const item = state.items[0];
    item.statusUpdatedAt = '2020-01-01'; // alt setzen
    api.updateItemField(item.id, 'status', 'rest');
    assert.strictEqual(item.status, 'rest');
    assert.strictEqual(item.statusUpdatedAt, api.todayStr());
  });

  test('updateItemField mit ungültigem status-Wert wird ignoriert', () => {
    const state = api.state();
    const item = state.items[0];
    const before = item.status;
    api.updateItemField(item.id, 'status', 'quatsch');
    assert.strictEqual(item.status, before);
  });

  test('updateItemField("qty", ...) funktioniert weiterhin wie vorher (Regressionstest)', () => {
    const state = api.state();
    const item = state.items[0];
    api.updateItemField(item.id, 'qty', '7');
    assert.strictEqual(item.qty, 7);
  });

  // ---- TEST 5: Verkäufe / Statistik nach Kategorie ----
  test('checkout() speichert category-Snapshot im Sale-Item', () => {
    const state = api.state();
    const item = state.items.find(i => i.qty > 0) || state.items[0];
    item.qty = Math.max(item.qty, 3);
    api.addToCart(item.id);
    api.checkout();
    const lastSale = state.sales[state.sales.length - 1];
    assert.strictEqual(lastSale.items[0].category, item.category);
  });

  test('salesByCategory() gruppiert korrekt und ohne Fehler bei alten Sales ohne category', () => {
    const state = api.state();
    state.sales.push({ id: 'old1', date: '2020-01-01', items: [{ itemId: 'x', name: 'Alte Karte', qty: 2, price: 5 }], total: 10 });
    const grouped = api.salesByCategory();
    const unbekannt = grouped.find(g => g.category === 'unbekannt');
    assert.ok(unbekannt && unbekannt.qty >= 2, 'Alte Sales ohne category landen nicht in "unbekannt"');
  });

  // ---- TEST 6: neue Items bekommen sofort einen Status ----
  test('addItem() setzt status=normal + statusUpdatedAt=heute', () => {
    const state = api.state();
    const before = state.items.length;
    api.addItem({
      name: { value: 'Testkarte X' }, category: { value: 'single' },
      qty: { value: '1' }, buyPrice: { value: '1' }, sellPrice: { value: '2' },
      set: { value: '' }, type: { value: '' }, rarity: { value: '' }, subtype: { value: '' },
      reset() {}
    });
    assert.strictEqual(state.items.length, before + 1);
    const newItem = state.items[state.items.length - 1];
    assert.strictEqual(newItem.status, 'normal');
    assert.strictEqual(newItem.statusUpdatedAt, api.todayStr());
  });

  // ---- TEST 7: VIEWS enthält taskboard an erster Stelle ----
  test('VIEWS[0] ist taskboard (Manus Wunsch: sofort sichtbar beim Öffnen)', () => {
    assert.strictEqual(api.VIEWS[0].key, 'taskboard');
  });

  // ---- TEST 8: Jede View rendert ohne Exception und liefert nicht-leeres HTML ----
  api.VIEWS.forEach(v => {
    test(`render(): View "${v.key}" wirft keinen Fehler und liefert HTML`, () => {
      api.setView(v.key);
      let html;
      const fns = { taskboard: api.renderTaskboard, kasse: api.renderKasse, lager: api.renderLager, ankauf: api.renderAnkauf, statistik: api.renderStatistik, preise: api.renderPreise, settings: api.renderSettings };
      html = fns[v.key]();
      assert.ok(typeof html === 'string' && html.length > 20, `View ${v.key} liefert kein sinnvolles HTML`);
    });
  });

  test('render() (voller App-Render, inkl. DOM-Stub) wirft keinen Fehler für taskboard', () => {
    api.setView('taskboard');
    api.render();
  });

  test('render() mit leerem state.items (Edge Case: leeres Lager) wirft keinen Fehler', () => {
    const state = api.state();
    const backup = state.items;
    state.items = [];
    try {
      api.VIEWS.forEach(v => {
        api.setView(v.key);
        api.render();
      });
    } finally {
      state.items = backup;
    }
  });

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
})();
