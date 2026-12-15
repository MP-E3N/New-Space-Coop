// ZWECK: Tests der Waffen (S3) ohne Browser: Fächer, Reichweite, Nachladen, Salve, Vorhalt, Treffer, Gleichlauf.
// START: npm test (oder: node tests/waffen.mjs)

import assert from 'node:assert/strict';
import { erstelleWelt, befehl, schritt, kopiereWelt } from '../src/sim/welt.js';
import { WAFFEN_DATEN, feuerLoesung, imBogen } from '../src/sim/waffen.js';
import { TAKT } from '../src/sim/konstanten.js';

let fehler = 0;
function test(name, fn) {
  try { fn(); console.log('  ok  ', name); }
  catch (e) { fehler++; console.log('  FEHLER', name, '\n       ', e.message); }
}
const lauf = (w, sek, je = () => {}) => { for (let i = 0; i < Math.round(sek * TAKT); i++) { schritt(w); je(w); } };

/** Welt mit dem Ziel an einer Stelle relativ zum Spieler (Spieler steht im Ursprung, Bug nach Norden). */
function weltMitZiel(x, y, kurs = 0) {
  const w = erstelleWelt();
  const z = w.schiffe[1];
  z.x = z.vorX = x; z.y = z.vorY = y; z.kurs = z.vorKurs = kurs;
  // S6: Der Kreuzer hat seitdem auch Türme (rundum). Diese S3-Tests prüfen Breitseiten und Bug — Türme prüft tests/abwehr.mjs.
  w.schiffe[0].waffen = w.schiffe[0].waffen.filter((x) => !WAFFEN_DATEN[x.art].turm);
  return w;
}
const name = (w, n) => w.schiffe[0].waffen.find((x) => x.name === n);

console.log('Waffen (S3)');

test('Ziel 3 km rechts querab: nur die Steuerbord-Breitseite feuert, als Salve aus 6 Rohren', () => {
  const w = weltMitZiel(3000, 0);
  lauf(w, 2);
  assert.equal(name(w, 'STEUERBORD').schuesse, WAFFEN_DATEN.breitseite.rohre);
  assert.equal(name(w, 'BACKBORD').schuesse, 0);
  assert.equal(name(w, 'BUG').schuesse, 0);
});

test('Ziel 3 km links querab: nur Backbord', () => {
  const w = weltMitZiel(-3000, 0);
  lauf(w, 2);
  assert.equal(name(w, 'BACKBORD').schuesse, 6);
  assert.equal(name(w, 'STEUERBORD').schuesse + name(w, 'BUG').schuesse, 0);
});

test('Ziel 5 km voraus: nur die Bugwaffe (Breitseiten reichen nicht und zeigen nicht hin)', () => {
  const w = weltMitZiel(0, 5000);
  lauf(w, 2);
  assert.equal(name(w, 'BUG').schuesse, 1);
  assert.equal(name(w, 'BACKBORD').schuesse + name(w, 'STEUERBORD').schuesse, 0);
});

test('Außerhalb der Reichweite (Ziel 5 km querab) und außerhalb jedes Fächers (45° rechts voraus): kein Schuss', () => {
  for (const [x, y] of [[5000, 0], [2000, 2000]]) {
    const w = weltMitZiel(x, y);
    lauf(w, 3);
    assert.equal(w.schiffe[0].waffen.reduce((n, x) => n + x.schuesse, 0), 0, 'Schuss bei ' + x + '/' + y);
  }
});

test('Nachladen: die Breitseite feuert erst nach ' + WAFFEN_DATEN.breitseite.nachladen + ' s wieder', () => {
  const w = weltMitZiel(3000, 0), st = name(w, 'STEUERBORD');
  let zweite = null;
  lauf(w, 30, (ww) => { if (zweite === null && st.schuesse > 6) zweite = ww.zeit; });
  assert.ok(zweite !== null, 'keine zweite Salve');
  const salve = (WAFFEN_DATEN.breitseite.rohre - 1) * WAFFEN_DATEN.breitseite.salveTakt;
  assert.ok(zweite >= WAFFEN_DATEN.breitseite.nachladen + salve - 0.1 && zweite < WAFFEN_DATEN.breitseite.nachladen + salve + 0.5, 'zweite Salve bei ' + zweite.toFixed(2) + ' s');
});

test('Stehendes Ziel querab: die Salve trifft (mindestens 4 von 6) und Treffer werden gezählt', () => {
  const w = weltMitZiel(3000, 0, 0);
  let ereignisse = 0;
  lauf(w, 8, (ww) => { ereignisse += ww.ereignisse.treffer.length; });
  assert.ok(w.schiffe[1].treffer >= 4, 'nur ' + w.schiffe[1].treffer + ' Treffer');
  assert.equal(ereignisse, w.schiffe[1].treffer);
  assert.equal(w.schiffe[1].schadenErhalten, w.schiffe[1].treffer * WAFFEN_DATEN.breitseite.schaden);
});

test('Vorhalt: auch bei eigener voller Fahrt trifft die Breitseite ein stehendes Ziel (Geschoss erbt das Schiffstempo)', () => {
  const w = weltMitZiel(3000, 1500);
  const s = w.schiffe[0];
  s.vy = 90; befehl(w, { schiff: 1, art: 'schub', stufe: 3 });
  lauf(w, 25);
  assert.ok(w.schiffe[1].treffer >= 4, 'nur ' + w.schiffe[1].treffer + ' Treffer');
});

test('Vorhalt rechnerisch: Richtung zeigt vor ein querlaufendes Ziel, Treffpunkt liegt auf dessen Bahn', () => {
  const w = weltMitZiel(3000, 0);
  const s = w.schiffe[0], z = w.schiffe[1], br = name(w, 'STEUERBORD');
  z.vy = 60;
  const l = feuerLoesung(s, br, z);
  assert.ok(l && l.richtung * 180 / Math.PI < 90, 'zielt nicht vor');
  const tx = Math.sin(l.richtung) * WAFFEN_DATEN.breitseite.tempo * l.zeit, ty = Math.cos(l.richtung) * WAFFEN_DATEN.breitseite.tempo * l.zeit;
  assert.ok(Math.hypot(tx - z.x, ty - (z.y + z.vy * l.zeit)) < 1, 'Treffpunkt daneben');
  assert.ok(imBogen(s, br, l.richtung));
});

test('Geschosse verschwinden am Ende der Reichweite (Ereignis „verpufft“), kein Schuss auf eigene Seite', () => {
  const w = weltMitZiel(3000, 0);
  w.schiffe[1].seite = 'spieler'; // Ziel wird Freund
  lauf(w, 3);
  assert.equal(w.schiffe[0].waffen.reduce((n, x) => n + x.schuesse, 0), 0);
  const w2 = weltMitZiel(3000, 0);
  let verpufft = 0;
  lauf(w2, 1); // Salve ist unterwegs
  w2.schiffe[1].x = w2.schiffe[1].vorX = 90000; // Ziel weg, die Salve fliegt ins Leere
  lauf(w2, 10, (ww) => { verpufft += ww.ereignisse.verpufft.length; });
  assert.equal(w2.geschosse.length, 0, 'Geschosse fliegen ewig');
  assert.ok(verpufft >= 1);
});

test('Gleichlauf: gleiche Befehle → bitgleiche Welt (Streuung aus dem Seed-Zufall), Welt bleibt reine Daten', () => {
  const fahre = () => {
    const w = weltMitZiel(3000, 800);
    befehl(w, { schiff: 1, art: 'schub', stufe: 2 });
    lauf(w, 40);
    return w;
  };
  const a = fahre(), b = fahre();
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  assert.deepEqual(kopiereWelt(a), JSON.parse(JSON.stringify(a)));
});

if (fehler) { console.log(fehler + ' Test(s) fehlgeschlagen'); process.exit(1); }
