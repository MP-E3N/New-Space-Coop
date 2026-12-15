// ZWECK: Tests für S6 ohne Browser: Zielsystem (wählen, abwählen, bevorzugt), Raketen (Start, Vorrat, Pause, Lenkung, Treffer,
//        Verpuffen), Türme (Raketenabwehr, Trefferquote), KI mit Ziel und Raketen, Gleichlauf.
// START: npm test (oder: node tests/abwehr.mjs)

import assert from 'node:assert/strict';
import { erstelleWelt, befehl, schritt } from '../src/sim/welt.js';
import { nimmSchaden } from '../src/sim/schaden.js';
import { RAKETE } from '../src/sim/raketen.js';
import { WAFFEN_DATEN } from '../src/sim/waffen.js';
import { TAKT } from '../src/sim/konstanten.js';

let fehler = 0;
function test(name, fn) {
  try { fn(); console.log('  ok  ', name); }
  catch (e) { fehler++; console.log('  FEHLER', name, '\n       ', e.message); }
}
const lauf = (w, sek, je = () => {}) => { for (let i = 0; i < Math.round(sek * TAKT); i++) { schritt(w); if (je(w) === false) return; } };
const setze = (s, x, y, kurs = s.kurs) => { s.x = s.vorX = x; s.y = s.vorY = y; s.kurs = s.vorKurs = kurs; };
/** Verband ohne KI und ohne Waffen: reine Testkulisse. */
function kulisse() {
  const w = erstelleWelt({ gegner: 'ki', lage: 'verband' });
  for (const s of w.schiffe) { s.ki = null; s.waffen = []; }
  return w;
}

console.log('Zielsystem, Türme, Raketen (S6)');

test('Ziel wählen und abwählen: nur heile Gegner; eigenes Schiff, Unbekanntes und null wählen ab', () => {
  const w = kulisse(), s = w.schiffe[0];
  befehl(w, { schiff: 1, art: 'ziel', ziel: 3 }); schritt(w);
  assert.equal(s.zielId, 3);
  for (const z of [1, 99, null]) { befehl(w, { schiff: 1, art: 'ziel', ziel: 3 }); befehl(w, { schiff: 1, art: 'ziel', ziel: z }); schritt(w); assert.equal(s.zielId, null, 'ziel ' + z); }
  assert.equal(befehl(w, { schiff: 1, art: 'ziel', ziel: 'x' }), false);
  befehl(w, { schiff: 1, art: 'ziel', ziel: 2 }); schritt(w);
  nimmSchaden(w, w.schiffe[1], 10000, 0, 0); schritt(w);
  assert.equal(s.zielId, null, 'zerstörtes Ziel bleibt gewählt');
  befehl(w, { schiff: 1, art: 'ziel', ziel: 2 }); schritt(w);
  assert.equal(s.zielId, null, 'Wrack lässt sich wählen');
});

test('Bevorzugt: Die Breitseite nimmt das gewählte Ziel, auch wenn ein anderer Gegner näher ist; ohne Ziel den nächsten', () => {
  const schiesse = (ziel) => {
    const w = kulisse(), s = w.schiffe[0];
    s.waffen = erstelleWelt({ gegner: 'keiner' }).schiffe[0].waffen.filter((x) => x.name === 'STEUERBORD');
    setze(w.schiffe[2], 2500, 300); setze(w.schiffe[3], 4000, -300); w.schiffe.splice(1, 1); // zwei Fregatten im Fächer
    if (ziel) befehl(w, { schiff: 1, art: 'ziel', ziel });
    lauf(w, 0.2);
    return s.waffen[0].ziel;
  };
  assert.equal(schiesse(null), 3);
  assert.equal(schiesse(4), 4);
});

test('Rakete: nur mit Ziel, Vorrat ' + RAKETE.vorrat + ', ' + RAKETE.pause + ' s Pause zwischen zwei Starts; Fregatten tragen keine', () => {
  const w = kulisse(), s = w.schiffe[0];
  befehl(w, { schiff: 1, art: 'rakete' }); schritt(w);
  assert.equal(w.raketen.length, 0, 'Start ohne Ziel');
  befehl(w, { schiff: 1, art: 'ziel', ziel: 2 }); befehl(w, { schiff: 1, art: 'rakete' }); befehl(w, { schiff: 1, art: 'rakete' }); schritt(w);
  assert.equal(w.raketen.length, 1, 'zweite Rakete ohne Pause');
  assert.equal(s.raketen.vorrat, RAKETE.vorrat - 1);
  let starts = 1;
  lauf(w, 60, (ww) => { befehl(ww, { schiff: 1, art: 'rakete' }); starts += ww.ereignisse.raketenStarts.length; });
  assert.equal(starts, RAKETE.vorrat, 'Vorrat');
  assert.equal(s.raketen.vorrat, 0);
  assert.equal(w.schiffe[2].raketen, null);
});

test('Rakete lenkt: trifft eine Fregatte, die mit voller Fahrt quer vorbeizieht, und richtet ' + RAKETE.schaden + ' Schaden an', () => {
  const w = kulisse(), f = w.schiffe[2];
  w.schiffe.splice(3, 1); w.schiffe.splice(1, 1);
  setze(f, -3000, 5000, Math.PI / 2); f.vx = 130; f.schubStufe = 3;
  befehl(w, { schiff: 1, art: 'ziel', ziel: 3 }); befehl(w, { schiff: 1, art: 'rakete' });
  let treffer = null;
  lauf(w, 40, (ww) => { const t = ww.ereignisse.treffer.find((x) => x.rakete); if (t) { treffer = t; return false; } });
  assert.ok(treffer && treffer.ziel === 3, 'kein Treffer');
  assert.equal(treffer.schild + treffer.huelle, RAKETE.schaden);
});

test('Ziel zerstört, bevor die Rakete ankommt: sie fliegt geradeaus weiter und verpufft nach ' + RAKETE.leben + ' s', () => {
  const w = kulisse();
  setze(w.schiffe[1], 0, 9000);
  befehl(w, { schiff: 1, art: 'ziel', ziel: 2 }); befehl(w, { schiff: 1, art: 'rakete' });
  lauf(w, 3);
  nimmSchaden(w, w.schiffe[1], 10000, 0, 0);
  for (const s of w.schiffe.slice(2)) setze(s, 9000, -9000);
  let verpufft = false;
  lauf(w, RAKETE.leben, (ww) => { if (ww.ereignisse.verpufft.some((v) => v.rakete)) verpufft = true; });
  assert.ok(verpufft && w.raketen.length === 0);
});

test('Türme fangen etwa die Hälfte einzelner Raketen ab (30–70 %), zwei kurz nacheinander kommen öfter durch', () => {
  const messe = (paar) => {
    let n = 0, ab = 0;
    for (let seed = 1; seed <= 6; seed++) for (const winkel of [0, 60, 120, 180, 240, 300]) {
      const w = erstelleWelt({ seed, gegner: 'ki', lage: 'duell' });
      const s = w.schiffe[0], g = w.schiffe[1];
      g.ki = null; g.waffen = []; s.waffen = s.waffen.filter((x) => x.art === 'deckturm');
      const a = winkel * Math.PI / 180; setze(g, Math.sin(a) * 6000, Math.cos(a) * 6000);
      befehl(w, { schiff: 2, art: 'ziel', ziel: 1 }); schritt(w); befehl(w, { schiff: 2, art: 'rakete' });
      for (let i = 0; i < 40 * TAKT; i++) {
        if (paar && i === 5 * TAKT) befehl(w, { schiff: 2, art: 'rakete' });
        schritt(w); n += w.ereignisse.raketenStarts.length; ab += w.ereignisse.abgefangen.length;
      }
    }
    return ab / n;
  };
  const einzel = messe(false), paar = messe(true);
  console.log('        gemessen: einzeln ' + Math.round(einzel * 100) + ' % abgefangen, Paar ' + Math.round(paar * 100) + ' %');
  assert.ok(einzel > 0.3 && einzel < 0.7);
  assert.ok(paar < einzel);
});

test('Ohne Rakete in der Nähe schießen die Türme auf Schiffe (Deckturm nur auf kurze Distanz)', () => {
  const w = kulisse(), s = w.schiffe[0];
  s.waffen = erstelleWelt({ gegner: 'keiner' }).schiffe[0].waffen.filter((x) => x.art === 'deckturm');
  setze(w.schiffe[1], 0, -WAFFEN_DATEN.deckturm.reichweite + 300); // direkt achteraus, nah
  lauf(w, 3);
  assert.ok(s.waffen.every((x) => x.schuesse > 0 && x.ziel === 2));
});

test('KI wählt ihr Ziel per Befehl und feuert Raketen (Duell, NORMAL)', () => {
  const w = erstelleWelt({ gegner: 'ki' });
  let starts = 0;
  lauf(w, 110, (ww) => { starts += ww.ereignisse.raketenStarts.filter((x) => x.schiff === 2).length; }); // nach ~150 s ist der Spieler zerstört
  assert.equal(w.schiffe[1].zielId, 1);
  assert.ok(starts >= 3, 'nur ' + starts + ' Raketen');
});

test('Gleichlauf: Gefecht mit Raketen und Abwehr läuft bitgleich', () => {
  const fahre = () => {
    const w = erstelleWelt({ seed: 9, gegner: 'ki', lage: 'verband' });
    befehl(w, { schiff: 1, art: 'ziel', ziel: 2 });
    lauf(w, 150, (ww) => { if (ww.tick % 150 === 0) befehl(ww, { schiff: 1, art: 'rakete' }); });
    return w;
  };
  const a = fahre();
  assert.ok(a.schiffe[0].raketen.vorrat < RAKETE.vorrat);
  assert.equal(JSON.stringify(a), JSON.stringify(fahre()));
});

if (fehler) { console.log(fehler + ' Test(s) fehlgeschlagen'); process.exit(1); }
