// ZWECK: Tests für S4 ohne Browser: Schild und Hülle, Zerstörung, Ende, Kurs-Befehl, KI-Gegner, Schwierigkeit, Neustart, Gleichlauf.
// START: npm test (oder: node tests/gefecht.mjs)

import assert from 'node:assert/strict';
import { erstelleWelt, befehl, schritt, neustart, kopiereWelt } from '../src/sim/welt.js';
import { nimmSchaden } from '../src/sim/schaden.js';
import { SCHIFFSTYPEN } from '../src/sim/schiffstypen.js';
import { WAFFEN_DATEN } from '../src/sim/waffen.js';
import { TAKT } from '../src/sim/konstanten.js';

let fehler = 0;
function test(name, fn) {
  try { fn(); console.log('  ok  ', name); }
  catch (e) { fehler++; console.log('  FEHLER', name, '\n       ', e.message); }
}
const lauf = (w, sek, je = () => {}) => { for (let i = 0; i < Math.round(sek * TAKT); i++) { schritt(w); if (je(w) === false) return; } };
const T = SCHIFFSTYPEN.kreuzer;
const grad = (r) => r * 180 / Math.PI;
const kurz = (d) => d - 2 * Math.PI * Math.floor((d + Math.PI) / (2 * Math.PI));

console.log('Gefecht (S4)');

test('Schaden geht erst auf den Schild, dann auf die Hülle', () => {
  const w = erstelleWelt({ gegner: 'keiner' }); const s = w.schiffe[0];
  const a = nimmSchaden(w, s, T.schild - 10, 0, 0);
  assert.deepEqual(a, { schild: T.schild - 10, huelle: 0 });
  const b = nimmSchaden(w, s, 30, 0, 0);
  assert.deepEqual(b, { schild: 10, huelle: 20 });
  assert.equal(s.schild, 0); assert.equal(s.huelle, T.huelle - 20);
});

test('Schild lädt erst nach ' + T.schildPause + ' s ohne Treffer, dann ' + T.schildLaden + ' Punkte je Sekunde', () => {
  const w = erstelleWelt({ gegner: 'keiner' }); const s = w.schiffe[0];
  nimmSchaden(w, s, T.schild, 0, 0);
  lauf(w, T.schildPause - 0.5);
  assert.equal(s.schild, 0, 'lädt zu früh');
  lauf(w, 0.5 + 10);
  assert.ok(Math.abs(s.schild - 10 * T.schildLaden) < T.schildLaden * 0.2, 'Schild ' + s.schild.toFixed(1));
  lauf(w, 60);
  assert.equal(s.schild, T.schild, 'nicht wieder voll');
});

test('Hülle 0: Schiff zerstört (Ereignis), treibt antriebslos, feuert nicht, nimmt keine Befehle — Gefecht zu Ende', () => {
  const w = erstelleWelt({ gegner: 'ki' }); const g = w.schiffe[1];
  let ereignis = null;
  nimmSchaden(w, g, 10000, g.x, g.y);
  ereignis = w.ereignisse.zerstoert[0];
  assert.ok(g.zerstoert && ereignis && ereignis.id === 2);
  assert.equal(g.schubStufe, 0);
  assert.equal(befehl(w, { schiff: 2, art: 'schub', stufe: 3 }), false);
  lauf(w, 1);
  assert.deepEqual(w.ende && w.ende.sieger, 'spieler');
  // Spieler zerstört → Niederlage
  const w2 = erstelleWelt({ gegner: 'ki' });
  nimmSchaden(w2, w2.schiffe[0], 10000, 0, 0);
  lauf(w2, 1);
  assert.equal(w2.ende.sieger, 'gegner');
});

test('Wrack wird nicht mehr getroffen und beschossen', () => {
  const w = erstelleWelt();
  const z = w.schiffe[1];
  z.x = z.vorX = 3000; z.y = z.vorY = 0;
  nimmSchaden(w, z, 10000, 0, 0);
  lauf(w, 5);
  assert.equal(w.schiffe[0].waffen.reduce((n, x) => n + x.schuesse, 0), 0);
});

test('Kurs-Befehl: das Schiff dreht ohne Pendeln auf den Kurs und hält ihn', () => {
  const w = erstelleWelt({ gegner: 'keiner' }); const s = w.schiffe[0];
  befehl(w, { schiff: 1, art: 'schub', stufe: 2 });
  lauf(w, 20);
  befehl(w, { schiff: 1, art: 'kurs', kurs: Math.PI / 2 });
  lauf(w, 60);
  assert.ok(Math.abs(grad(kurz(s.kurs - Math.PI / 2))) < 2, 'Kurs ' + grad(s.kurs).toFixed(1));
  let maxAbw = 0;
  lauf(w, 30, () => { maxAbw = Math.max(maxAbw, Math.abs(grad(kurz(s.kurs - Math.PI / 2)))); });
  assert.ok(maxAbw < 1, 'schwankt um ' + maxAbw.toFixed(2) + '°');
  befehl(w, { schiff: 1, art: 'ruder', stufe: 2 }); lauf(w, 0.1);
  assert.equal(s.kursSoll, null, 'Hand am Ruder beendet den Kurs-Autopiloten');
});

test('KI: fährt heran und hält sich auf Breitseiten-Abstand, den Spieler querab', () => {
  const w = erstelleWelt({ gegner: 'ki' }); const s = w.schiffe[0], g = w.schiffe[1];
  w.schiffe[0].waffen = []; // Spieler wehrt sich nicht → der Abstand ist allein Sache der KI
  lauf(w, 100);
  let n = 0, querab = 0, imBand = 0;
  lauf(w, 60, () => {
    n++;
    const d = Math.hypot(g.x - s.x, g.y - s.y);
    if (d > 2000 && d < WAFFEN_DATEN.breitseite.reichweite) imBand++;
    const rel = Math.abs(grad(kurz(Math.atan2(s.x - g.x, s.y - g.y) - g.kurs)));
    if (Math.abs(rel - 90) < 25) querab++;
  });
  assert.ok(imBand / n > 0.9, 'nur ' + Math.round(imBand / n * 100) + ' % im Breitseiten-Abstand');
  assert.ok(querab / n > 0.8, 'nur ' + Math.round(querab / n * 100) + ' % querab');
  assert.ok(g.waffen.some((x) => x.art === 'breitseite' && x.schuesse >= 12), 'KI feuert keine Breitseiten');
});

test('KI (NORMAL) besiegt einen Spieler, der nur dasteht, in 2–5 Minuten (Duell etwa 3–4 Minuten)', () => {
  const w = erstelleWelt({ gegner: 'ki' });
  lauf(w, 600, (ww) => !ww.ende);
  assert.ok(w.ende && w.ende.sieger === 'gegner', 'kein Sieg der KI');
  assert.ok(w.ende.zeit > 120 && w.ende.zeit < 300, 'Dauer ' + Math.round(w.ende.zeit) + ' s');
});

test('Schwierigkeit: LEICHT lädt langsamer und streut mehr, SCHWER hat mehr Hülle; der Spieler bleibt gleich', () => {
  const l = erstelleWelt({ gegner: 'ki', schwierigkeit: 'leicht' }), n = erstelleWelt({ gegner: 'ki' }), h = erstelleWelt({ gegner: 'ki', schwierigkeit: 'schwer' });
  assert.ok(l.schiffe[1].nachladeFaktor > 1 && l.schiffe[1].streuFaktor > 1);
  assert.equal(n.schiffe[1].nachladeFaktor, 1);
  assert.ok(h.schiffe[1].huelleMax > n.schiffe[1].huelleMax && l.schiffe[1].huelleMax < n.schiffe[1].huelleMax);
  for (const w of [l, n, h]) assert.equal(w.schiffe[0].huelleMax, T.huelle);
  const dauer = (sw) => { const w = erstelleWelt({ gegner: 'ki', schwierigkeit: sw }); lauf(w, 900, (ww) => !ww.ende); return w.ende ? w.ende.zeit : 900; };
  assert.ok(dauer('leicht') > dauer('schwer'), 'LEICHT ist nicht leichter als SCHWER');
});

test('Neustart: dieselbe Welt-Referenz, frische Schiffe, Runde + 1, neue Schwierigkeit', () => {
  const w = erstelleWelt({ gegner: 'ki' });
  lauf(w, 120);
  const ref = w;
  neustart(w, { gegner: 'ki', schwierigkeit: 'schwer' });
  assert.equal(ref, w);
  assert.equal(w.runde, 2); assert.equal(w.tick, 0); assert.equal(w.ende, null);
  assert.equal(w.schwierigkeit, 'schwer');
  assert.equal(w.schiffe[0].huelle, T.huelle); assert.equal(w.geschosse.length, 0);
});

test('Gleichlauf: zwei Gefechte mit KI laufen bitgleich, Welt bleibt reine Daten', () => {
  const fahre = () => { const w = erstelleWelt({ seed: 5, gegner: 'ki' }); befehl(w, { schiff: 1, art: 'schub', stufe: 2 }); lauf(w, 150); return w; };
  const a = fahre(), b = fahre();
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  assert.deepEqual(kopiereWelt(a), JSON.parse(JSON.stringify(a)));
});

if (fehler) { console.log(fehler + ' Test(s) fehlgeschlagen'); process.exit(1); }
