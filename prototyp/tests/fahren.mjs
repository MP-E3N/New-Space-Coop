// ZWECK: Tests des Fahrgefühls (S1) ohne Browser: Anfahren, Bremsen, Wendekreis, Ruderträgheit, Gleichlauf.
// START: npm test (oder: node tests/fahren.mjs)
// WARUM Grenzen statt exakter Werte: Die Fahrwerte in src/sim/schiffstypen.js sollen sich feinjustieren lassen. Die Tests
//        schlagen erst an, wenn das Schiff nicht mehr „schwer“ ist oder etwas grundsätzlich falsch läuft.

import assert from 'node:assert/strict';
import { erstelleWelt, befehl, schritt, kopiereWelt } from '../src/sim/welt.js';
import { tempoLaengs } from '../src/sim/schiff.js';
import { TAKT } from '../src/sim/konstanten.js';

let fehler = 0;
function test(name, fn) {
  try { fn(); console.log('  ok  ', name); }
  catch (e) { fehler++; console.log('  FEHLER', name, '\n       ', e.message); }
}
const lauf = (w, sek) => { for (let i = 0; i < Math.round(sek * TAKT); i++) schritt(w); };
const grad = (rad) => rad * 180 / Math.PI;

/** Fährt mit Schubstufe und hartem Ruder rechts, bis es eingeschwungen ist, und misst dann einen ganzen Kreis. */
function wendekreis(schubStufe) {
  const w = erstelleWelt(); const s = w.schiffe[0];
  befehl(w, { schiff: 1, art: 'schub', stufe: schubStufe }); lauf(w, 80);
  befehl(w, { schiff: 1, art: 'ruder', stufe: 2 }); lauf(w, 60);
  const punkte = []; let gedreht = 0; const start = w.zeit;
  while (gedreht < Math.PI * 2) {
    const vor = s.kurs; schritt(w);
    let d = s.kurs - vor; if (d < -Math.PI) d += Math.PI * 2; if (d > Math.PI) d -= Math.PI * 2;
    gedreht += d; punkte.push([s.x, s.y]);
  }
  const mx = punkte.reduce((a, p) => a + p[0], 0) / punkte.length;
  const my = punkte.reduce((a, p) => a + p[1], 0) / punkte.length;
  const radius = punkte.reduce((a, p) => a + Math.hypot(p[0] - mx, p[1] - my), 0) / punkte.length;
  return { radius, dauer: w.zeit - start };
}

console.log('Fahren (S1)');

test('Anfahren: von STOPP auf VOLL braucht 20–50 s bis 95 % und überschießt nicht', () => {
  const w = erstelleWelt(); const s = w.schiffe[0];
  befehl(w, { schiff: 1, art: 'schub', stufe: 3 });
  let t95 = null, hoechst = 0;
  for (let i = 0; i < 100 * TAKT; i++) {
    schritt(w); const v = tempoLaengs(s); hoechst = Math.max(hoechst, v);
    if (t95 === null && v >= 0.95 * 90) t95 = w.zeit;
  }
  assert.ok(t95 !== null, 'erreicht VOLL nie');
  assert.ok(t95 >= 20 && t95 <= 50, 'Anfahrzeit ' + t95.toFixed(1) + ' s');
  assert.ok(hoechst <= 90 + 1e-9, 'überschießt auf ' + hoechst);
});

test('Bremsen: von VOLL auf STOPP rollt das Schiff mindestens 1,5 km aus und kommt zum Stehen', () => {
  const w = erstelleWelt(); const s = w.schiffe[0];
  befehl(w, { schiff: 1, art: 'schub', stufe: 3 }); lauf(w, 80);
  const y0 = s.y;
  befehl(w, { schiff: 1, art: 'schub', stufe: 0 }); lauf(w, 120);
  const weg = s.y - y0;
  assert.ok(weg >= 1500 && weg <= 4000, 'Bremsweg ' + weg.toFixed(0) + ' m');
  assert.ok(Math.hypot(s.vx, s.vy) < 0.01, 'steht nicht: ' + Math.hypot(s.vx, s.vy));
});

test('Wendekreis: bei VOLL und hartem Ruder 0,8–1,6 km Radius, ein Kreis dauert über 45 s', () => {
  const { radius, dauer } = wendekreis(3);
  assert.ok(radius >= 800 && radius <= 1600, 'Radius ' + radius.toFixed(0) + ' m');
  assert.ok(dauer >= 45, 'Kreis in ' + dauer.toFixed(1) + ' s');
});

test('Wendekreis: langsam fahren gibt einen engeren Kreis als volle Fahrt', () => {
  const langsam = wendekreis(1).radius, voll = wendekreis(3).radius;
  assert.ok(langsam < voll * 0.75, 'langsam ' + langsam.toFixed(0) + ' m, voll ' + voll.toFixed(0) + ' m');
});

test('Ruderträgheit: 1 s nach HART RECHTS dreht das Schiff noch kaum (< 25 % der Enddrehrate)', () => {
  const w = erstelleWelt(); const s = w.schiffe[0];
  befehl(w, { schiff: 1, art: 'schub', stufe: 3 }); lauf(w, 80);
  befehl(w, { schiff: 1, art: 'ruder', stufe: 2 }); lauf(w, 1);
  const frueh = s.drehrate; lauf(w, 30);
  assert.ok(s.drehrate > 0, 'dreht nicht nach rechts');
  assert.ok(frueh < 0.25 * s.drehrate, 'nach 1 s schon ' + grad(frueh).toFixed(2) + ' von ' + grad(s.drehrate).toFixed(2) + ' °/s');
});

test('Richtung: Ruder rechts dreht im Uhrzeigersinn (Kurs wächst), Bug zeigt bei Kurs 0 nach Norden', () => {
  const w = erstelleWelt(); const s = w.schiffe[0];
  befehl(w, { schiff: 1, art: 'schub', stufe: 2 }); lauf(w, 20);
  assert.ok(s.y > 100 && Math.abs(s.x) < 1e-6, 'fährt nicht nach Norden: ' + s.x + ', ' + s.y);
  befehl(w, { schiff: 1, art: 'ruder', stufe: 2 }); lauf(w, 10);
  assert.ok(s.kurs > 0.05 && s.kurs < Math.PI, 'Kurs ' + grad(s.kurs).toFixed(1) + '°');
  assert.ok(s.x > 0, 'driftet nicht nach Osten');
});

test('Rutschen: in der Kurve weicht die Fahrtrichtung vom Bug ab (Trägheit sichtbar)', () => {
  const w = erstelleWelt(); const s = w.schiffe[0];
  befehl(w, { schiff: 1, art: 'schub', stufe: 3 }); lauf(w, 80);
  befehl(w, { schiff: 1, art: 'ruder', stufe: 2 }); lauf(w, 20);
  const fahrt = Math.atan2(s.vx, s.vy); let abw = s.kurs - fahrt;
  abw = ((abw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  assert.ok(grad(abw) > 3 && grad(abw) < 25, 'Abweichung ' + grad(abw).toFixed(1) + '°');
});

test('Gleichlauf: gleiche Befehle in gleichen Schritten → bitgleiche Welt', () => {
  const plan = [[0, 'schub', 3], [200, 'ruder', 1], [700, 'ruder', -2], [1300, 'schub', 1], [1800, 'ruder', 0]];
  function spiele() {
    const w = erstelleWelt({ seed: 42 });
    for (let i = 0; i < 2400; i++) {
      for (const [t, art, stufe] of plan) if (t === i) befehl(w, { schiff: 1, art, stufe });
      schritt(w);
    }
    return w;
  }
  assert.deepEqual(spiele(), spiele());
});

test('Befehle: ungültige Werte werden verworfen', () => {
  const w = erstelleWelt();
  assert.equal(befehl(w, { schiff: 1, art: 'schub', stufe: 7 }), false);
  assert.equal(befehl(w, { schiff: 1, art: 'ruder', stufe: 0.5 }), false);
  assert.equal(befehl(w, { schiff: 99, art: 'schub', stufe: 1 }), false);
  assert.equal(befehl(w, { schiff: 1, art: 'feuer' }), false);
  assert.equal(w.eingang.length, 0);
});

test('Kopie: der Weltzustand ist reine Daten (für späteren Versand an Mitspieler)', () => {
  const w = erstelleWelt(); befehl(w, { schiff: 1, art: 'schub', stufe: 2 }); lauf(w, 5);
  const k = kopiereWelt(w);
  assert.deepEqual(JSON.parse(JSON.stringify(w)), k);
  lauf(w, 1); lauf(k, 1);
  assert.deepEqual(w, k);
});

if (fehler) { console.log(fehler + ' Test(s) fehlgeschlagen'); process.exit(1); }
