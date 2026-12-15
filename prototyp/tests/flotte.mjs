// ZWECK: Tests für S5 ohne Browser: Gefechtslagen mit mehreren Gegnern, Fregatte (schnell, Rundum-Turm), Lauer-KI, Ende erst
//        nach dem letzten Gegner, Gleichlauf.
// START: npm test (oder: node tests/flotte.mjs)

import assert from 'node:assert/strict';
import { erstelleWelt, befehl, schritt, neustart, LAGEN } from '../src/sim/welt.js';
import { nimmSchaden } from '../src/sim/schaden.js';
import { SCHIFFSTYPEN } from '../src/sim/schiffstypen.js';
import { imBogen, WAFFEN_DATEN } from '../src/sim/waffen.js';
import { erstelleKi } from '../src/sim/ki.js';
import { TAKT } from '../src/sim/konstanten.js';
import { wendeRadius } from '../src/sim/schiff.js';

let fehler = 0;
function test(name, fn) {
  try { fn(); console.log('  ok  ', name); }
  catch (e) { fehler++; console.log('  FEHLER', name, '\n       ', e.message); }
}
const lauf = (w, sek, je = () => {}) => { for (let i = 0; i < Math.round(sek * TAKT); i++) { schritt(w); if (je(w) === false) return; } };
const K = SCHIFFSTYPEN.kreuzer, F = SCHIFFSTYPEN.fregatte;
const BREITSEITEN = [-1, 1].map((sg) => ({ art: 'breitseite', richtung: sg * Math.PI / 2 }));

console.log('Mehrere Gegner (S5)');

test('Lagen: DUELL = 1 Kreuzer, 2 FREGATTEN, VERBAND = Kreuzer + 2 Fregatten (Ids 2, 3, 4); Unbekanntes → Duell', () => {
  const typen = (lage) => erstelleWelt({ gegner: 'ki', lage }).schiffe.filter((s) => s.seite === 'gegner').map((s) => s.id + s.typ);
  assert.deepEqual(typen('duell'), ['2kreuzer']);
  assert.deepEqual(typen('fregatten'), ['2fregatte', '3fregatte']);
  assert.deepEqual(typen('verband'), ['2kreuzer', '3fregatte', '4fregatte']);
  assert.deepEqual(typen('quatsch'), ['2kreuzer']);
  assert.deepEqual(Object.keys(LAGEN), ['duell', 'fregatten', 'verband']);
  assert.equal(erstelleWelt({ gegner: 'ki' }).lage, 'duell', 'Standard muss das Duell aus S4 bleiben');
  for (const s of erstelleWelt({ gegner: 'ki', lage: 'verband' }).schiffe.slice(1)) assert.ok(s.ki, 'Gegner ' + s.id + ' ohne KI');
});

test('Fregatte: schneller und wendiger als der Kreuzer, aber viel weniger Schild und Hülle', () => {
  assert.ok(F.tempo[3] > K.tempo[3] * 1.3);
  assert.ok(wendeRadius(F, F.tempo[3]) < wendeRadius(K, K.tempo[3]) * 0.6);
  assert.ok(F.huelle + F.schild < (K.huelle + K.schild) * 0.4);
  assert.ok(F.schildPause > WAFFEN_DATEN.breitseite.nachladen, 'Schild lädt sonst zwischen zwei Breitseiten');
  // gemessen: 0 auf VOLL
  const w = erstelleWelt({ gegner: 'keiner' });
  w.schiffe[0].typ = 'fregatte';
  befehl(w, { schiff: 1, art: 'schub', stufe: 3 });
  let t = null; lauf(w, 60, (ww) => { if (ww.schiffe[0].vy >= F.tempo[3] - 1) { t = ww.zeit; return false; } });
  assert.ok(t !== null && t < 30, 'braucht ' + t + ' s');
});

test('Turm der Fregatte trifft rundum: auch ein Ziel direkt achteraus wird beschossen', () => {
  const w = erstelleWelt({ gegner: 'ki', lage: 'fregatten' });
  const s = w.schiffe[0], f = w.schiffe[1];
  w.schiffe.length = 2; f.ki = null; s.waffen = [];
  f.x = f.vorX = 0; f.y = f.vorY = 2500; f.kurs = f.vorKurs = 0; // Spieler 2,5 km genau hinter ihr
  assert.ok(imBogen(f, f.waffen[0], Math.PI));
  lauf(w, 8);
  assert.ok(f.waffen[0].schuesse >= 2, 'Schüsse ' + f.waffen[0].schuesse);
  assert.ok(s.treffer > 0, 'keine Treffer');
});

test('Fregatte lauert schräg hinter dem Kreuzer: meist außerhalb beider Breitseiten-Fächer, aber in Turm-Reichweite', () => {
  const w = erstelleWelt({ gegner: 'ki', lage: 'fregatten' });
  const s = w.schiffe[0];
  w.schiffe.length = 2; s.waffen = []; // eine Fregatte, der Spieler fährt nur geradeaus
  befehl(w, { schiff: 1, art: 'schub', stufe: 2 });
  const f = w.schiffe[1];
  lauf(w, 90);
  let n = 0, frei = 0, nah = 0;
  lauf(w, 90, () => {
    n++;
    const r = Math.atan2(f.x - s.x, f.y - s.y), d = Math.hypot(f.x - s.x, f.y - s.y);
    if (!BREITSEITEN.some((b) => imBogen(s, b, r))) frei++;
    if (d < WAFFEN_DATEN.turm.reichweite) nah++;
  });
  console.log('        gemessen: ' + Math.round(frei / n * 100) + ' % außerhalb der Fächer, ' + Math.round(nah / n * 100) + ' % in Reichweite');
  assert.equal(f.ki.lage, 'lauern');
  assert.ok(frei / n > 0.85, 'nur ' + Math.round(frei / n * 100) + ' % außerhalb der Fächer');
  assert.ok(nah / n > 0.85, 'nur ' + Math.round(nah / n * 100) + ' % in Turm-Reichweite');
});

test('Gegner kämpfen einzeln: jede KI denkt zu eigener Zeit und nimmt ihr eigenes Ziel', () => {
  const w = erstelleWelt({ gegner: 'ki', lage: 'verband' });
  const uhren = w.schiffe.slice(1).map((s) => s.ki.denkUhr);
  assert.equal(new Set(uhren).size, 3, 'alle denken im selben Schritt');
  lauf(w, 40);
  const lagen = w.schiffe.slice(1).map((s) => s.ki.lage);
  assert.ok(lagen.every((l) => l !== 'ruhe'), lagen.join(','));
});

test('Ende erst, wenn der letzte Gegner zerstört ist', () => {
  const w = erstelleWelt({ gegner: 'ki', lage: 'verband' });
  nimmSchaden(w, w.schiffe[1], 10000, 0, 0);
  nimmSchaden(w, w.schiffe[2], 10000, 0, 0);
  lauf(w, 1);
  assert.equal(w.ende, null, 'Gefecht endet zu früh');
  nimmSchaden(w, w.schiffe[3], 10000, 0, 0);
  lauf(w, 1);
  assert.equal(w.ende?.sieger, 'spieler');
});

test('Zwei Fregatten (NORMAL) besiegen einen Spieler, der nur dasteht, in 3–6 Minuten', () => {
  const w = erstelleWelt({ gegner: 'ki', lage: 'fregatten' });
  lauf(w, 600, (ww) => !ww.ende);
  assert.ok(w.ende && w.ende.sieger === 'gegner', 'kein Sieg der Fregatten');
  assert.ok(w.ende.zeit > 180 && w.ende.zeit < 360, 'Dauer ' + Math.round(w.ende.zeit) + ' s');
});

test('Eine Fregatte allein verliert gegen einen Kreuzer, der wie die KI kämpft', () => {
  const w = erstelleWelt({ gegner: 'ki', lage: 'fregatten' });
  w.schiffe.length = 2;
  w.schiffe[0].ki = erstelleKi();
  lauf(w, 900, (ww) => !ww.ende);
  assert.equal(w.ende?.sieger, 'spieler', 'Ende: ' + JSON.stringify(w.ende));
});

test('Neustart behält die Lage nur, wenn sie mitgegeben wird; Gleichlauf im Verband bitgleich', () => {
  const w = erstelleWelt({ gegner: 'ki', lage: 'verband' });
  lauf(w, 30);
  neustart(w, { gegner: 'ki', lage: 'fregatten' });
  assert.equal(w.lage, 'fregatten'); assert.equal(w.schiffe.length, 3);
  const fahre = () => { const x = erstelleWelt({ seed: 7, gegner: 'ki', lage: 'verband' }); befehl(x, { schiff: 1, art: 'schub', stufe: 3 }); lauf(x, 120); return x; };
  assert.equal(JSON.stringify(fahre()), JSON.stringify(fahre()));
});

if (fehler) { console.log(fehler + ' Test(s) fehlgeschlagen'); process.exit(1); }
