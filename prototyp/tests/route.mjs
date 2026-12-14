// ZWECK: Tests der Wegpunkte (S2) ohne Browser: erreicht, Reihenfolge, Kurven schneiden, kein Pendeln, Sonderfälle,
//        und (S2b) Tempo vor engen Kurven + angehängte Punkte werden nicht übersprungen.
// START: npm test (oder: node tests/route.mjs)

import assert from 'node:assert/strict';
import { erstelleWelt, befehl, schritt } from '../src/sim/welt.js';
import { ROUTE } from '../src/sim/route.js';
import { tempoLaengs } from '../src/sim/schiff.js';
import { TAKT, KARTE_HALB } from '../src/sim/konstanten.js';

let fehler = 0;
function test(name, fn) {
  try { fn(); console.log('  ok  ', name); }
  catch (e) { fehler++; console.log('  FEHLER', name, '\n       ', e.message); }
}
const lauf = (w, sek) => { for (let i = 0; i < Math.round(sek * TAKT); i++) schritt(w); };
const QUADRAT = [{ x: 0, y: 5000 }, { x: 5000, y: 5000 }, { x: 5000, y: 0 }, { x: 0, y: 0 }];

/** Setzt eine Route und fährt, bis sie leer ist (oder bis max s). Liefert Messwerte. */
function fahreRoute({ schub = 3, punkte, vorlauf = 0, max = 600 }) {
  const w = erstelleWelt(); const s = w.schiffe[0];
  befehl(w, { schiff: 1, art: 'schub', stufe: schub }); lauf(w, vorlauf);
  befehl(w, { schiff: 1, art: 'route', punkte }); schritt(w);
  const start = w.zeit, minAbstand = punkte.map(() => Infinity), umschaltAbstand = [];
  let rest = s.route.length, wechsel = 0, letzteSeite = 0, vMin = Infinity, vMax = 0;
  const tempoBeiPunkt = [];
  while (s.route.length && w.zeit - start < max) {
    const ziel = s.route[0], abstandVorher = Math.hypot(ziel.x - s.x, ziel.y - s.y);
    schritt(w);
    punkte.forEach((p, i) => { minAbstand[i] = Math.min(minAbstand[i], Math.hypot(p.x - s.x, p.y - s.y)); });
    if (s.route.length < rest) { umschaltAbstand.push(abstandVorher); tempoBeiPunkt.push(tempoLaengs(s)); rest = s.route.length; }
    const v = tempoLaengs(s); vMax = Math.max(vMax, v);
    if (w.zeit - start > 20) vMin = Math.min(vMin, v); // ab 20 s: Anfahren aus dem Stand zählt nicht
    const seite = Math.abs(s.ruderSoll) > 0.08 ? Math.sign(s.ruderSoll) : 0;
    if (seite && letzteSeite && seite !== letzteSeite) wechsel++;
    if (seite) letzteSeite = seite;
  }
  return { w, s, dauer: w.zeit - start, fertig: s.route.length === 0, minAbstand, umschaltAbstand, wechsel, vMin, vMax, tempoBeiPunkt };
}

console.log('Wegpunkte (S2)');

test('Ein Wegpunkt aus dem Stand: Schub springt auf HALB, Punkt wird erreicht (< 200 m)', () => {
  const w = erstelleWelt(); const s = w.schiffe[0];
  befehl(w, { schiff: 1, art: 'route', punkte: [{ x: 2000, y: 2500 }] }); schritt(w);
  assert.equal(s.schubStufe, 2);
  const r = fahreRoute({ schub: 0, punkte: [{ x: 2000, y: 2500 }] });
  assert.ok(r.fertig, 'nicht erreicht nach ' + r.dauer.toFixed(0) + ' s');
  assert.ok(r.minAbstand[0] <= ROUTE.annahme + 1, 'Abstand ' + r.minAbstand[0].toFixed(0) + ' m');
  assert.equal(r.s.ruderSoll, 0, 'Ruder nach dem Ziel nicht Mitte');
});

test('Route aus 4 Punkten (Quadrat 5 km, VOLL): alle der Reihe nach, jede Ecke näher als 400 m', () => {
  const r = fahreRoute({ punkte: QUADRAT });
  assert.ok(r.fertig, 'Route nicht fertig nach ' + r.dauer.toFixed(0) + ' s');
  assert.equal(r.umschaltAbstand.length, 4, 'Punkte abgehakt: ' + r.umschaltAbstand.length);
  r.minAbstand.forEach((m, i) => assert.ok(m < 400, 'Punkt ' + (i + 1) + ': ' + m.toFixed(0) + ' m'));
  assert.ok(r.dauer < 320, 'dauert ' + r.dauer.toFixed(0) + ' s');
});

test('Kurven schneiden: an einer 90°-Ecke wird schon über 500 m vor dem Punkt auf den nächsten umgeschaltet', () => {
  const r = fahreRoute({ punkte: QUADRAT, vorlauf: 40 });
  for (const a of r.umschaltAbstand.slice(0, 3)) assert.ok(a > 500, 'umgeschaltet bei ' + a.toFixed(0) + ' m');
  assert.ok(r.minAbstand[1] > 20, 'fährt stur durch den Punkt (' + r.minAbstand[1].toFixed(0) + ' m)');
});

test('Kein Pendeln: höchstens 1 Ruderwechsel im Quadrat, danach Kurs ruhig (< 0,5°)', () => {
  const r = fahreRoute({ punkte: QUADRAT });
  assert.ok(r.wechsel <= 1, r.wechsel + ' Ruderwechsel');
  let lo = 0, hi = 0;
  lauf(r.w, 20); // Nachdrehen nach dem letzten Punkt abwarten
  const k1 = r.s.kurs;
  for (let i = 0; i < 20 * TAKT; i++) {
    schritt(r.w);
    const d = ((r.s.kurs - k1 + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    lo = Math.min(lo, d); hi = Math.max(hi, d);
  }
  assert.ok((hi - lo) * 180 / Math.PI < 0.5, 'Kursband ' + ((hi - lo) * 180 / Math.PI).toFixed(2) + '°');
});

test('Lange Gerade: der Kurs pendelt nicht (Band < 0,3° auf den letzten 4 km)', () => {
  const w = erstelleWelt(); const s = w.schiffe[0];
  befehl(w, { schiff: 1, art: 'schub', stufe: 3 }); lauf(w, 30);
  befehl(w, { schiff: 1, art: 'route', punkte: [{ x: 1500, y: 9500 }] }); lauf(w, 40);
  let lo = Infinity, hi = -Infinity;
  while (s.route.length && Math.hypot(1500 - s.x, 9500 - s.y) > 600) {
    schritt(w);
    if (Math.hypot(1500 - s.x, 9500 - s.y) < 4600) { lo = Math.min(lo, s.kurs); hi = Math.max(hi, s.kurs); }
  }
  assert.ok((hi - lo) * 180 / Math.PI < 0.3, 'Band ' + ((hi - lo) * 180 / Math.PI).toFixed(2) + '°');
});

test('Punkt 600 m hinter dem Schiff bei VOLL: Kehrtwende statt Dauerkreisen, erreicht in < 150 s', () => {
  const r = fahreRoute({ punkte: [{ x: 0, y: -600 }], vorlauf: 40, max: 300 });
  assert.ok(r.fertig, 'nicht erreicht nach ' + r.dauer.toFixed(0) + ' s');
  assert.ok(r.dauer < 150, 'dauert ' + r.dauer.toFixed(0) + ' s');
});

test('Punkt 500 m quer zum stehenden Schiff (im Wendekreis): wird trotzdem erreicht', () => {
  const r = fahreRoute({ schub: 0, punkte: [{ x: 500, y: 0 }], max: 300 });
  assert.ok(r.fertig, 'nicht erreicht nach ' + r.dauer.toFixed(0) + ' s');
  assert.ok(r.minAbstand[0] <= ROUTE.annahme + 1, 'Abstand ' + r.minAbstand[0].toFixed(0) + ' m');
});

test('Anhängen: ohne Umschalt wird ersetzt, mit Umschalt angehängt', () => {
  const w = erstelleWelt(); const s = w.schiffe[0];
  befehl(w, { schiff: 1, art: 'route', punkte: [{ x: 0, y: 3000 }] });
  befehl(w, { schiff: 1, art: 'route', punkte: [{ x: 3000, y: 3000 }], anhaengen: true });
  befehl(w, { schiff: 1, art: 'route', punkte: [{ x: 3000, y: 0 }], anhaengen: true });
  schritt(w);
  assert.deepEqual(s.route, [{ x: 0, y: 3000 }, { x: 3000, y: 3000 }, { x: 3000, y: 0 }]);
  befehl(w, { schiff: 1, art: 'route', punkte: [{ x: -1000, y: 0 }] }); schritt(w);
  assert.deepEqual(s.route, [{ x: -1000, y: 0 }]);
});

test('Hand am Ruder beendet die Route; Route löschen stellt das Ruder auf Mitte', () => {
  const w = erstelleWelt(); const s = w.schiffe[0];
  befehl(w, { schiff: 1, art: 'route', punkte: [{ x: 3000, y: 0 }] }); lauf(w, 5);
  assert.ok(s.ruderSoll > 0, 'Autopilot lenkt nicht nach rechts');
  befehl(w, { schiff: 1, art: 'ruder', stufe: -1 }); schritt(w);
  assert.equal(s.route.length, 0);
  assert.equal(s.ruderSoll, -0.5);
  befehl(w, { schiff: 1, art: 'route', punkte: [{ x: 3000, y: 0 }] }); lauf(w, 5);
  befehl(w, { schiff: 1, art: 'routeLoeschen' }); schritt(w);
  assert.equal(s.route.length, 0);
  assert.equal(s.ruderSoll, 0);
});

test('Befehle: Punkte außerhalb der Karte an den Rand, Unsinn wird verworfen', () => {
  const w = erstelleWelt(); const s = w.schiffe[0];
  assert.ok(befehl(w, { schiff: 1, art: 'route', punkte: [{ x: 99999, y: -99999 }] }));
  schritt(w);
  assert.deepEqual(s.route, [{ x: KARTE_HALB, y: -KARTE_HALB }]);
  assert.equal(befehl(w, { schiff: 1, art: 'route', punkte: [] }), false);
  assert.equal(befehl(w, { schiff: 1, art: 'route', punkte: [{ x: NaN, y: 0 }] }), false);
  assert.equal(befehl(w, { schiff: 1, art: 'route', punkte: [{ x: '5', y: 0 }] }), false);
  assert.equal(befehl(w, { schiff: 1, art: 'route', punkte: Array.from({ length: ROUTE.maxPunkte + 1 }, () => ({ x: 0, y: 0 })) }), false);
  assert.equal(befehl(w, { schiff: 1, art: 'route' }), false);
});

test('Gleichlauf: gleiche Routen-Befehle → bitgleiche Welt', () => {
  function spiele() {
    const w = erstelleWelt({ seed: 7 });
    for (let i = 0; i < 3000; i++) {
      if (i === 0) befehl(w, { schiff: 1, art: 'route', punkte: QUADRAT.slice(0, 2) });
      if (i === 900) befehl(w, { schiff: 1, art: 'route', punkte: [{ x: -2000, y: 1000 }], anhaengen: true });
      if (i === 1500) befehl(w, { schiff: 1, art: 'schub', stufe: 3 });
      schritt(w);
    }
    return w;
  }
  assert.deepEqual(spiele(), spiele());
});

console.log('Tempo vor Kurven und angehängte Punkte (S2b)');

// Nutzer-Fund 1: Erst ein Punkt, dann per Umschalt weitere — der Autopilot hakte den ersten sofort ab und übersprang Punkte.
// Punkte so dicht, wie man sie bei Standard-Zoom klickt (1–1,5 km), nacheinander alle 2 s angehängt, bei voller Fahrt.
test('Umschalt nach dem ersten Punkt: dicht geklickte Punkte werden alle der Reihe nach angefahren (jeder < 300 m)', () => {
  const punkte = [{ x: 300, y: 3700 }, { x: 1300, y: 4100 }, { x: 1200, y: 2900 }, { x: -200, y: 3100 }];
  const w = erstelleWelt(); const s = w.schiffe[0];
  befehl(w, { schiff: 1, art: 'schub', stufe: 3 }); lauf(w, 40);
  const minAbstand = punkte.map(() => Infinity);
  let gesetzt = 0;
  const start = w.zeit;
  while (w.zeit - start < 400 && (gesetzt < punkte.length || s.route.length)) {
    if (gesetzt < punkte.length && w.zeit - start >= gesetzt * 2) {
      befehl(w, { schiff: 1, art: 'route', punkte: [punkte[gesetzt]], anhaengen: gesetzt > 0 }); gesetzt++;
    }
    schritt(w);
    punkte.forEach((p, i) => { minAbstand[i] = Math.min(minAbstand[i], Math.hypot(p.x - s.x, p.y - s.y)); });
  }
  assert.equal(s.route.length, 0, 'Route nicht fertig');
  minAbstand.forEach((m, i) => assert.ok(m < 300, 'Punkt ' + (i + 1) + ' nur auf ' + m.toFixed(0) + ' m angefahren'));
});

test('Angehängter Punkt hakt den aktuellen nicht ab, solange das Schiff noch nicht dort ist', () => {
  const w = erstelleWelt(); const s = w.schiffe[0];
  befehl(w, { schiff: 1, art: 'schub', stufe: 3 }); lauf(w, 40);
  befehl(w, { schiff: 1, art: 'route', punkte: [{ x: 0, y: s.y + 900 }] }); schritt(w);
  befehl(w, { schiff: 1, art: 'route', punkte: [{ x: 1200, y: s.y + 900 }], anhaengen: true }); schritt(w);
  assert.equal(s.route.length, 2, 'erster Punkt sofort abgehakt');
});

// Nutzer-Fund 2: keine Halbkreise um den Wegpunkt, nur weil die Fahrt zu hoch ist
test('Enge Kehre (zwei 90°-Ecken, 1,5 km Versatz) bei VOLL: bremst vor der Kurve (< 60 m/s), hält nicht an, ist in < 200 s durch', () => {
  const r = fahreRoute({ punkte: [{ x: 0, y: 6500 }, { x: 1500, y: 6500 }, { x: 1500, y: 0 }], vorlauf: 40 });
  assert.ok(r.fertig, 'nicht fertig nach ' + r.dauer.toFixed(0) + ' s (kreist?)');
  assert.ok(r.dauer < 200, 'dauert ' + r.dauer.toFixed(0) + ' s');
  assert.ok(r.tempoBeiPunkt[0] < 60, 'an Ecke 1 noch ' + r.tempoBeiPunkt[0].toFixed(0) + ' m/s');
  assert.ok(r.vMin >= ROUTE.kurveMin - 0.5, 'zu langsam: ' + r.vMin.toFixed(1) + ' m/s');
  r.minAbstand.slice(0, 2).forEach((m, i) => assert.ok(m < 250, 'Ecke ' + (i + 1) + ': ' + m.toFixed(0) + ' m'));
});

test('Nach der Kurve beschleunigt das Schiff wieder auf die Schubstufe', () => {
  const r = fahreRoute({ punkte: [{ x: 0, y: 6500 }, { x: 1500, y: 6500 }, { x: 1500, y: -3000 }], vorlauf: 40 });
  assert.ok(r.fertig);
  assert.ok(tempoLaengs(r.s) > 85, 'am Ende nur ' + tempoLaengs(r.s).toFixed(0) + ' m/s');
  assert.equal(r.s.tempoGrenze, null, 'Tempogrenze bleibt nach dem Ziel stehen');
});

test('Weite Ecken (Quadrat 5 km) kosten bei VOLL kaum Fahrt (nie unter 60 m/s)', () => {
  const r = fahreRoute({ punkte: QUADRAT, vorlauf: 40 });
  assert.ok(r.vMin > 60, 'bremst unnötig auf ' + r.vMin.toFixed(0) + ' m/s');
});

test('Nie schneller als die Schubstufe: auf LANGSAM bleibt es bei höchstens 25 m/s', () => {
  const r = fahreRoute({ schub: 1, punkte: [{ x: 0, y: 3000 }, { x: 2000, y: 3000 }, { x: 2000, y: 0 }] });
  assert.ok(r.fertig);
  assert.ok(r.vMax <= 25 + 1e-6, 'fährt ' + r.vMax.toFixed(1) + ' m/s');
});

test('Kein Kreisen: Punkt 500 m quer zum fahrenden Schiff wird erreicht, mit höchstens 4 Ruderwechseln', () => {
  const w0 = erstelleWelt(); const s0 = w0.schiffe[0];
  befehl(w0, { schiff: 1, art: 'schub', stufe: 2 }); lauf(w0, 30);
  const r = fahreRoute({ schub: 2, punkte: [{ x: 500, y: s0.y + 300 }], vorlauf: 30, max: 300 });
  assert.ok(r.fertig, 'nicht erreicht nach ' + r.dauer.toFixed(0) + ' s');
  assert.ok(r.wechsel <= 4, r.wechsel + ' Ruderwechsel');
});

console.log('Drehen auf der Stelle (S4b)');

test('Im Stand mit hartem Ruder dreht das Schiff auf der Stelle (30 s → mindestens 90°, bewegt sich kaum)', () => {
  const w = erstelleWelt(); const s = w.schiffe[0];
  befehl(w, { schiff: 1, art: 'ruder', stufe: 2 }); lauf(w, 30);
  assert.ok(s.kurs * 180 / Math.PI > 90, 'nur ' + (s.kurs * 180 / Math.PI).toFixed(0) + '°');
  assert.ok(Math.hypot(s.x, s.y) < 5);
});

test('Wegpunkt 150 m neben dem stehenden Schiff wird nicht ignoriert: es dreht sich auf der Stelle hin', () => {
  const w = erstelleWelt(); const s = w.schiffe[0];
  befehl(w, { schiff: 1, art: 'route', punkte: [{ x: 150, y: 20 }] });
  let i = 0;
  for (; i < 90 * TAKT && (i < 2 || s.route.length); i++) schritt(w);
  assert.equal(s.route.length, 0, 'nicht fertig');
  const ziel = Math.atan2(150, 20) * 180 / Math.PI, k = s.kurs * 180 / Math.PI;
  assert.ok(w.zeit > 10, 'sofort abgehakt (' + w.zeit.toFixed(1) + ' s)');
  assert.ok(Math.abs(k - ziel) < 15, 'Kurs ' + k.toFixed(0) + '° statt ' + ziel.toFixed(0) + '°');
  assert.ok(Math.hypot(s.x, s.y) < 30, 'ist ' + Math.hypot(s.x, s.y).toFixed(0) + ' m weggefahren');
});

test('Wegpunkt 400 m quer bei HALB: hält an, dreht auf der Stelle und fährt hin (statt zu kreisen)', () => {
  const w = erstelleWelt(); const s = w.schiffe[0];
  befehl(w, { schiff: 1, art: 'schub', stufe: 2 }); lauf(w, 40);
  const p = { x: s.x + 400, y: s.y };
  befehl(w, { schiff: 1, art: 'route', punkte: [p] });
  let gedreht = false, min = Infinity;
  for (let i = 0; i < 200 * TAKT && (i < 2 || s.route.length); i++) {
    schritt(w); if (s.routeDrehen && s.tempoGrenze === 0) gedreht = true;
    min = Math.min(min, Math.hypot(s.x - p.x, s.y - p.y));
  }
  assert.ok(gedreht, 'nie auf der Stelle gedreht');
  assert.equal(s.route.length, 0, 'nicht erreicht');
  assert.ok(min <= ROUTE.annahme + 1, 'nur auf ' + min.toFixed(0) + ' m');
});

if (fehler) { console.log(fehler + ' Test(s) fehlgeschlagen'); process.exit(1); }
