// ZWECK: Waffen der Schiffe (S3): Breitseiten links/rechts und Bugwaffe, Nachladen, Zielwahl, Salven, Geschosse, Treffer.
//        S5: Turm der Fregatte (rundum, leicht).
// S6: Türme auch auf dem Kreuzer (vorn + achtern). Türme schießen anfliegende Raketen ab (ABWEHR): Eine feindliche Rakete in
//        ABWEHR.reichweite geht jedem Schiff vor; ein Turm-Geschoss, das näher als ABWEHR.radius an ihr vorbeifliegt, zerstört sie
//        (Ereignis abgefangen). Gewähltes Ziel (s.zielId, Befehl 'ziel'): jede Waffe nimmt es, sobald es in Fächer und Reichweite
//        liegt, sonst wie bisher den nächsten Gegner (Nutzer-Entscheidung S6: „bevorzugt“).
// EREIGNISSE: welt.ereignisse wird seit S6 am Anfang von schritt() (welt.js) geleert, nicht mehr hier.
// LIEFERT: erstelleWaffen(typ) → Waffenzustand je Schiff · schrittWaffen(welt) (einmal je Sim-Schritt, nach der Bewegung)
//          feuerLoesung(schuetze, waffe, ziel) → { richtung, abstand, zeit } | null · imBogen(schiff, waffe, richtung) → bool
//          rohrPunkt(schiff, waffe, i) → { x, y } · WAFFEN_DATEN (Typwerte)
// FEUER: alles automatisch (Nutzer-Entscheidung S3). Eine Waffe feuert, sobald sie geladen ist und ein Gegner (andere
//        `seite`) mit Vorhalt im Fächer und in Reichweite liegt. Nächster Gegner zuerst.
// SCHADEN (S4): Treffer gehen über nimmSchaden (schaden.js): erst Schild, dann Hülle. Ereignis treffer trägt schild/huelle.
//        Schwierigkeit (nur KI-Schiffe): s.nachladeFaktor (× Nachladezeit) und s.streuFaktor (× Streuung), sonst 1.
// EREIGNISSE: welt.ereignisse = { schuesse, treffer, verpufft, zerstoert } — gilt nur für DIESEN Schritt (die Grafik liest sie nach
//        jedem Schritt). WARUM Ereignisse statt Zustand: Mündungsblitz und Einschlag sind Augenblicke, kein Zustand.
// REGEL: kein Three.js, kein DOM, kein Math.random (Streuung aus welt.zufall). Alles Daten → Koop/Gleichlauf.
// KOORDINATEN: x = Osten, y = Norden, Kurs 0 = Norden, im Uhrzeigersinn. Richtung einer Waffe relativ zum Bug
//        (−π/2 = links/Backbord, +π/2 = rechts/Steuerbord).

import { DT } from './konstanten.js';
import { zufallsZahl } from './zufall.js';
import { SCHIFFSTYPEN } from './schiffstypen.js';
import { nimmSchaden } from './schaden.js';

const GRAD = Math.PI / 180;

/** Waffen-Typwerte. WARUM Breitseite = Salve mehrerer Rohre: das große träge Schiff soll sich drehen MÜSSEN, um seine
 *  Hauptkraft ins Ziel zu bringen; der Bug ist schwer, weit und eng — für den Anflug. */
export const WAFFEN_DATEN = Object.freeze({
  breitseite: Object.freeze({
    bogen: 40 * GRAD,          // halber Fächer → 80° Schusswinkel
    reichweite: 4500,          // m
    nachladen: 12,             // s für die ganze Batterie
    rohre: 6, salveTakt: 0.15, // s zwischen zwei Rohren einer Salve (Salve dauert < 1 s)
    tempo: 750,                // m/s Mündungsgeschwindigkeit (zum Schiffstempo dazu)
    streu: 0.5 * GRAD,         // größte Abweichung je Rohr
    schaden: 10, schwer: false,
  }),
  bug: Object.freeze({
    bogen: 12 * GRAD, reichweite: 6500, nachladen: 20, rohre: 1, salveTakt: 0,
    tempo: 1100, streu: 0.15 * GRAD, schaden: 45, schwer: true,
  }),
  // S5: Turm der Fregatte — dreht rundum (Fächer 360°), schießt oft, aber leicht. Kürzere Reichweite als die Breitseite:
  // WARUM: Die Fregatte muss nah heran, und dort ist sie in Reichweite der Kreuzer-Breitseite.
  turm: Object.freeze({
    bogen: Math.PI, reichweite: 3200, nachladen: 7, rohre: 2, salveTakt: 0.3,
    tempo: 700, streu: 0.6 * GRAD, schaden: 5, schwer: false, turm: true, abwehr: true,
  }),
  // S6: Deckturm des Kreuzers — rundum, vor allem Raketenabwehr; gegen Schiffe schwach. WARUM schwach: Mit dem Fregatten-Turm
  // auf dem Kreuzer wurden Fregatten harmlos (ein Spieler, der nur dastand, gewann gegen zwei; S5-Balance dahin).
  deckturm: Object.freeze({
    bogen: Math.PI, reichweite: 1900, nachladen: 8, rohre: 2, salveTakt: 0.25,
    tempo: 800, streu: 0.5 * GRAD, schaden: 3, schwer: false, turm: true, abwehr: true,
  }),
});

/** S6: Raketenabwehr der Türme. */
export const ABWEHR = Object.freeze({
  reichweite: 2000, // m: so nah muss eine feindliche Rakete sein, damit ein Turm sie statt eines Schiffs nimmt
  chance: 0.08,     // je naher Vorbeiflug: so oft wird sie wirklich zerstört — WARUM nicht nur Geometrie: eine Rakete, die genau
                    // anfliegt, bewegt sich nicht seitlich und wurde sonst zu 100 % abgeschossen (gemessen, auch mit 6 m Radius)
  radius: 20,       // m: so nah muss ein Turm-Geschoss an ihr vorbeifliegen
});

/** Bewaffnung je Schiffsklasse: Art, Richtung relativ zum Bug, Name für die Anzeige, laengs = Ort eines Turms (Anteil der
 *  Länge vom Mittelpunkt, + = vorn). Die Grafik setzt die Turm-Modelle an dieselben Stellen. */
export const BEWAFFNUNG = Object.freeze({
  kreuzer: [
    { art: 'breitseite', richtung: -Math.PI / 2, name: 'BACKBORD' },
    { art: 'bug', richtung: 0, name: 'BUG' },
    { art: 'breitseite', richtung: Math.PI / 2, name: 'STEUERBORD' },
    { art: 'deckturm', richtung: 0, name: 'TURM V', laengs: 0.3 },   // S6
    { art: 'deckturm', richtung: 0, name: 'TURM A', laengs: -0.36 }, // S6 (hinter dem Aufbau)
  ],
  fregatte: [
    { art: 'turm', richtung: 0, name: 'TURM', laengs: 0.15 },
  ],
});

export function erstelleWaffen(typ) {
  return (BEWAFFNUNG[typ] ?? []).map((w) => ({
    art: w.art, richtung: w.richtung, name: w.name, laengs: w.laengs ?? 0,
    nachladen: 0,      // s bis wieder geladen (0 = geladen)
    salveRest: 0,      // Rohre, die in der laufenden Salve noch feuern
    salveUhr: 0,       // s bis zum nächsten Rohr der Salve
    ziel: null,        // id des Ziels der laufenden Salve
    zielRakete: false, // S6: das Ziel ist eine Rakete (id aus welt.raketen)
    schuesse: 0,       // Zähler (Anzeige/Tests)
  }));
}

const kurzWinkel = (w) => w - 2 * Math.PI * Math.floor((w + Math.PI) / (2 * Math.PI));
const peilung = (dx, dy) => Math.atan2(dx, dy); // 0 = Norden, im Uhrzeigersinn

/** Mündung von Rohr i: Breitseite längs verteilt an der Bordwand, Bug an der Spitze. */
export function rohrPunkt(s, w, i) {
  const t = SCHIFFSTYPEN[s.typ], D = WAFFEN_DATEN[w.art];
  let laengs, quer;
  if (w.art === 'bug') { laengs = t.laenge * 0.5; quer = 0; }
  else if (D.turm) { laengs = t.laenge * w.laengs; quer = 0; } // S5/S6: Turm auf dem Deck
  else {
    laengs = D.rohre > 1 ? (i / (D.rohre - 1) - 0.5) * t.laenge * 0.6 : 0;
    quer = Math.sign(w.richtung) * t.breite * 0.5;
  }
  const fx = Math.sin(s.kurs), fy = Math.cos(s.kurs); // Bug
  const rx = Math.cos(s.kurs), ry = -Math.sin(s.kurs); // rechts
  return { x: s.x + fx * laengs + rx * quer, y: s.y + fy * laengs + ry * quer };
}

/** Liegt die Weltrichtung im Fächer der Waffe? */
export function imBogen(s, w, richtung) {
  return Math.abs(kurzWinkel(richtung - (s.kurs + w.richtung))) <= WAFFEN_DATEN[w.art].bogen;
}

/** Vorhalt: Richtung, in die ein Geschoss vom Punkt p aus fliegen muss, um das Ziel zu treffen (beide bewegen sich;
 *  das Geschoss erbt das Schiffstempo, deshalb zählt die RELATIVE Geschwindigkeit). null = holt das Ziel nicht ein. */
export function feuerLoesung(s, w, ziel, p = { x: s.x, y: s.y }) {
  const D = WAFFEN_DATEN[w.art];
  const dx = ziel.x - p.x, dy = ziel.y - p.y, wx = ziel.vx - s.vx, wy = ziel.vy - s.vy;
  // |d + w·t| = v·t  →  (w² − v²)t² + 2(d·w)t + d² = 0
  const a = wx * wx + wy * wy - D.tempo * D.tempo, b = 2 * (dx * wx + dy * wy), c = dx * dx + dy * dy;
  let t;
  if (Math.abs(a) < 1e-9) t = b < 0 ? -c / b : -1;
  else {
    const disk = b * b - 4 * a * c;
    if (disk < 0) return null;
    const r = Math.sqrt(disk), t1 = (-b - r) / (2 * a), t2 = (-b + r) / (2 * a);
    t = Math.min(t1, t2) > 0 ? Math.min(t1, t2) : Math.max(t1, t2);
  }
  if (!(t > 0)) return null;
  const zx = dx + wx * t, zy = dy + wy * t;
  return { richtung: peilung(zx, zy), abstand: Math.hypot(zx, zy), zeit: t };
}

/** S6: Ein Schiff ist ein mögliches Ziel dieser Waffe (Gegner, heil, in Fächer und Reichweite). */
function moeglich(s, w, z) {
  if (!z || z.seite === s.seite || z.zerstoert) return null;
  const l = feuerLoesung(s, w, z);
  return l && l.abstand <= WAFFEN_DATEN[w.art].reichweite && imBogen(s, w, l.richtung) ? l : null;
}

/** → { ziel, rakete } oder null. Reihenfolge: Rakete im Abwehrbereich (nur Türme) → gewähltes Ziel → nächster Gegner. */
function waehleZiel(welt, s, w) {
  const D = WAFFEN_DATEN[w.art];
  if (D.abwehr) {
    let best = null, bestAbstand = ABWEHR.reichweite;
    for (const r of welt.raketen ?? []) {
      if (r.seite === s.seite || r.weg) continue;
      const l = feuerLoesung(s, w, r);
      if (l && l.abstand < bestAbstand) { best = r; bestAbstand = l.abstand; }
    }
    if (best) return { ziel: best, rakete: true };
  }
  const gewaehlt = s.zielId == null ? null : welt.schiffe.find((z) => z.id === s.zielId);
  if (moeglich(s, w, gewaehlt)) return { ziel: gewaehlt, rakete: false };
  let best = null, bestAbstand = Infinity;
  for (const z of welt.schiffe) {
    if (z.seite === s.seite || z.zerstoert) continue;
    const l = feuerLoesung(s, w, z);
    if (!l || l.abstand > D.reichweite || !imBogen(s, w, l.richtung)) continue;
    if (l.abstand < bestAbstand) { best = z; bestAbstand = l.abstand; }
  }
  return best ? { ziel: best, rakete: false } : null;
}

function feuere(welt, s, w, i) {
  const D = WAFFEN_DATEN[w.art];
  const p = rohrPunkt(s, w, i);
  const ziel = w.zielRakete ? (welt.raketen ?? []).find((z) => z.id === w.ziel && !z.weg) : welt.schiffe.find((z) => z.id === w.ziel);
  const l = ziel ? feuerLoesung(s, w, ziel, p) : null;
  // Ziel weg oder aus dem Fächer gedreht: das Rohr feuert trotzdem quer heraus (die Salve ist ausgelöst)
  let r = l && imBogen(s, w, l.richtung) ? l.richtung : s.kurs + w.richtung;
  r += (zufallsZahl(welt.zufall) * 2 - 1) * D.streu * (s.streuFaktor ?? 1);
  const leben = (D.reichweite * 1.1) / D.tempo;
  welt.geschosse.push({
    x: p.x, y: p.y, vorX: p.x, vorY: p.y,
    vx: s.vx + Math.sin(r) * D.tempo, vy: s.vy + Math.cos(r) * D.tempo,
    rest: leben, schaden: D.schaden, schwer: D.schwer, von: s.id, seite: s.seite, art: w.art, abwehr: !!D.abwehr,
  });
  welt.ereignisse.schuesse.push({ x: p.x, y: p.y, richtung: r, vx: s.vx, vy: s.vy, schwer: D.schwer, schiff: s.id });
  w.schuesse++;
}

/** Schneidet die Strecke a→b das Rechteck des Schiffs? Liefert den Anteil 0..1 entlang der Strecke oder −1. */
export function treffAnteil(z, ax, ay, bx, by) {
  const t = SCHIFFSTYPEN[z.typ];
  const fx = Math.sin(z.kurs), fy = Math.cos(z.kurs), rx = Math.cos(z.kurs), ry = -Math.sin(z.kurs);
  const p0l = (ax - z.x) * fx + (ay - z.y) * fy, p0q = (ax - z.x) * rx + (ay - z.y) * ry;
  const dl = (bx - ax) * fx + (by - ay) * fy, dq = (bx - ax) * rx + (by - ay) * ry;
  let t0 = 0, t1 = 1;
  // Liang-Barsky gegen |längs| ≤ L/2, |quer| ≤ B/2
  for (const [p, q] of [[-dl, p0l + t.laenge / 2], [dl, t.laenge / 2 - p0l], [-dq, p0q + t.breite / 2], [dq, t.breite / 2 - p0q]]) {
    if (p === 0) { if (q < 0) return -1; continue; }
    const r = q / p;
    if (p < 0) { if (r > t1) return -1; if (r > t0) t0 = r; }
    else { if (r < t0) return -1; if (r < t1) t1 = r; }
  }
  return t0;
}

/** S6: Fliegt das Geschoss in diesem Schritt nah genug an einer feindlichen Rakete vorbei? Dann sind beide weg (r.weg). */
function fangeRakete(welt, g) {
  const dx = g.x - g.vorX, dy = g.y - g.vorY, l2 = dx * dx + dy * dy || 1;
  for (const r of welt.raketen ?? []) {
    if (r.weg || r.seite === g.seite) continue;
    const u = Math.max(0, Math.min(1, ((r.x - g.vorX) * dx + (r.y - g.vorY) * dy) / l2));
    if (Math.hypot(g.vorX + dx * u - r.x, g.vorY + dy * u - r.y) > ABWEHR.radius) continue;
    if (zufallsZahl(welt.zufall) >= ABWEHR.chance) continue; // knapp daneben — das Geschoss fliegt weiter
    r.weg = true;
    welt.ereignisse.abgefangen.push({ x: r.x, y: r.y, rakete: r.id, von: g.von });
    return true;
  }
  return false;
}

/** Ein Sim-Schritt aller Waffen und Geschosse. Ereignisse dieses Schritts landen in welt.ereignisse. */
export function schrittWaffen(welt) {
  const E = welt.ereignisse;
  for (const s of welt.schiffe) {
    if (s.zerstoert || !s.waffen) continue;
    s.waffen.forEach((w) => {
      const D = WAFFEN_DATEN[w.art];
      if (w.salveRest > 0) {
        w.salveUhr -= DT;
        while (w.salveRest > 0 && w.salveUhr <= 0) {
          feuere(welt, s, w, D.rohre - w.salveRest);
          w.salveRest--; w.salveUhr += D.salveTakt;
        }
        return;
      }
      if (w.nachladen > 0) { w.nachladen = Math.max(0, w.nachladen - DT); return; }
      const ziel = waehleZiel(welt, s, w);
      if (!ziel) return;
      w.ziel = ziel.ziel.id; w.zielRakete = ziel.rakete; w.salveRest = D.rohre; w.salveUhr = 0; w.nachladen = D.nachladen * (s.nachladeFaktor ?? 1);
      // gleich im selben Schritt das erste Rohr
      feuere(welt, s, w, 0); w.salveRest--; w.salveUhr = D.salveTakt;
    });
  }
  const bleiben = [];
  for (const g of welt.geschosse) {
    g.vorX = g.x; g.vorY = g.y;
    g.x += g.vx * DT; g.y += g.vy * DT; g.rest -= DT;
    if (g.abwehr && fangeRakete(welt, g)) continue; // S6: Turm-Geschoss holt eine Rakete herunter
    let getroffen = null, anteil = 2;
    for (const z of welt.schiffe) {
      if (z.seite === g.seite || z.zerstoert) continue;
      const a = treffAnteil(z, g.vorX, g.vorY, g.x, g.y);
      if (a >= 0 && a < anteil) { anteil = a; getroffen = z; }
    }
    if (getroffen) {
      const x = g.vorX + (g.x - g.vorX) * anteil, y = g.vorY + (g.y - g.vorY) * anteil;
      getroffen.treffer = (getroffen.treffer ?? 0) + 1;
      getroffen.schadenErhalten = (getroffen.schadenErhalten ?? 0) + g.schaden;
      const ab = getroffen.huelle !== undefined ? nimmSchaden(welt, getroffen, g.schaden, x, y) : { schild: 0, huelle: g.schaden };
      const v = Math.hypot(g.vx, g.vy) || 1;
      E.treffer.push({ x, y, rx: g.vx / v, ry: g.vy / v, schwer: g.schwer, ziel: getroffen.id, von: g.von, schaden: g.schaden,
        schild: ab.schild, huelle: ab.huelle });
      continue;
    }
    if (g.rest <= 0) { E.verpufft.push({ x: g.x, y: g.y, schwer: g.schwer }); continue; }
    bleiben.push(g);
  }
  welt.geschosse = bleiben;
}
