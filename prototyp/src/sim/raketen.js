// ZWECK: Gelenkte Raketen (S6): Start auf Befehl, Lenkung aufs Ziel, Treffer, Ablauf. Abgefangen werden sie in waffen.js
//        (Turm-Geschosse, Nutzer-Entscheidung S6: Türme schießen auch Raketen ab).
// LIEFERT: RAKETE (Werte) · erstelleRaketen(typ) → { vorrat, pause } | null · starteRakete(welt, schiff) → bool
//          schrittRaketen(welt) (einmal je Sim-Schritt, nach schrittWaffen) · raketeMitId(welt, id)
// MODELL (Nutzer-Entscheidung S6: gelenkt, Vorrat): Nur mit gewähltem Ziel (s.zielId). Vorrat je Gefecht, kurze Pause zwischen
//        zwei Starts. Die Rakete startet vom Deck in Richtung Ziel, beschleunigt auf `tempo` und dreht höchstens `drehen` rad/s
//        auf einen Vorhaltepunkt. Ist das Ziel zerstört, fliegt sie geradeaus weiter und verpufft nach `leben` Sekunden.
// TREFFER: Strecke des letzten Schritts schneidet den Rumpf eines Gegners (wie Geschosse) → nimmSchaden, Ereignis treffer
//        (schwer, rakete: true). Ereignisse: welt.ereignisse.raketenStarts, .treffer, .verpufft.
// REGEL: kein Three.js, kein DOM, kein Math.random. welt.raketen = reine Daten (Koop: wird mit der Welt übertragen).

import { DT } from './konstanten.js';
import { nimmSchaden } from './schaden.js';
import { treffAnteil } from './waffen.js';

export const RAKETE = Object.freeze({
  vorrat: 8,         // je Gefecht (Kreuzer)
  pause: 4,          // s zwischen zwei Starts desselben Schiffs
  startTempo: 60,    // m/s zusätzlich zum Schiffstempo beim Start
  tempo: 320,        // m/s Höchsttempo
  beschleunigung: 90,// m/s²
  drehen: 30 * Math.PI / 180, // rad/s → Wendekreis bei vollem Tempo ≈ 600 m
  leben: 45,         // s, dann verpufft sie
  schaden: 50,       // eine volle Breitseite (6 × 10) ist 60
});

/** Welche Klassen Raketen tragen: nur der Kreuzer (Nutzer-Entscheidung S6: „alle Kreuzer“). */
const TRAEGER = Object.freeze({ kreuzer: true });

export function erstelleRaketen(typ) {
  return TRAEGER[typ] ? { vorrat: RAKETE.vorrat, pause: 0 } : null;
}

export const raketeMitId = (welt, id) => (welt.raketen ?? []).find((r) => r.id === id) ?? null;

const ZWEI_PI = Math.PI * 2;
const kurzWinkel = (d) => d - ZWEI_PI * Math.floor((d + Math.PI) / ZWEI_PI);
const peilung = (dx, dy) => Math.atan2(dx, dy);

function gueltigesZiel(welt, s) {
  const z = s.zielId == null ? null : welt.schiffe.find((x) => x.id === s.zielId);
  return z && !z.zerstoert && z.seite !== s.seite ? z : null;
}

/** Startet eine Rakete, wenn Ziel, Vorrat und Pause es erlauben. */
export function starteRakete(welt, s) {
  const r = s.raketen, z = gueltigesZiel(welt, s);
  if (!r || s.zerstoert || !z || r.vorrat <= 0 || r.pause > 0) return false;
  r.vorrat -= 1; r.pause = RAKETE.pause;
  const kurs = peilung(z.x - s.x, z.y - s.y);
  const v0 = Math.max(0, s.vx * Math.sin(kurs) + s.vy * Math.cos(kurs)) + RAKETE.startTempo;
  welt.raketenZaehler = (welt.raketenZaehler ?? 0) + 1;
  const rakete = {
    id: welt.raketenZaehler, von: s.id, seite: s.seite, ziel: z.id,
    x: s.x, y: s.y, vorX: s.x, vorY: s.y, kurs, tempo: v0,
    vx: Math.sin(kurs) * v0, vy: Math.cos(kurs) * v0, alter: 0, weg: false,
  };
  welt.raketen.push(rakete);
  welt.ereignisse.raketenStarts.push({ x: s.x, y: s.y, kurs, schiff: s.id, seite: s.seite });
  return true;
}

export function schrittRaketen(welt) {
  for (const s of welt.schiffe) if (s.raketen && s.raketen.pause > 0) s.raketen.pause = Math.max(0, s.raketen.pause - DT);
  const E = welt.ereignisse, bleiben = [];
  for (const r of welt.raketen) {
    if (r.weg) continue; // in diesem Schritt abgefangen (waffen.js)
    r.alter += DT;
    const z = welt.schiffe.find((x) => x.id === r.ziel);
    if (z && !z.zerstoert) {
      // Vorhalt: dorthin, wo das Ziel nach der geschätzten Flugzeit ist
      const d = Math.hypot(z.x - r.x, z.y - r.y), t = d / Math.max(r.tempo, 1);
      const soll = peilung(z.x + z.vx * t - r.x, z.y + z.vy * t - r.y);
      const dreh = kurzWinkel(soll - r.kurs), max = RAKETE.drehen * DT;
      r.kurs += dreh > max ? max : dreh < -max ? -max : dreh;
    }
    r.tempo = Math.min(RAKETE.tempo, r.tempo + RAKETE.beschleunigung * DT);
    r.vx = Math.sin(r.kurs) * r.tempo; r.vy = Math.cos(r.kurs) * r.tempo;
    r.vorX = r.x; r.vorY = r.y;
    r.x += r.vx * DT; r.y += r.vy * DT;
    // Treffer an irgendeinem Gegner (auch einem, der dazwischen fährt)
    let getroffen = null, anteil = 2;
    for (const g of welt.schiffe) {
      if (g.seite === r.seite || g.zerstoert) continue;
      const a = treffAnteil(g, r.vorX, r.vorY, r.x, r.y);
      if (a >= 0 && a < anteil) { anteil = a; getroffen = g; }
    }
    if (getroffen) {
      const x = r.vorX + (r.x - r.vorX) * anteil, y = r.vorY + (r.y - r.vorY) * anteil;
      getroffen.treffer = (getroffen.treffer ?? 0) + 1;
      getroffen.schadenErhalten = (getroffen.schadenErhalten ?? 0) + RAKETE.schaden;
      const ab = nimmSchaden(welt, getroffen, RAKETE.schaden, x, y);
      E.treffer.push({ x, y, rx: Math.sin(r.kurs), ry: Math.cos(r.kurs), schwer: true, rakete: true, ziel: getroffen.id, von: r.von,
        schaden: RAKETE.schaden, schild: ab.schild, huelle: ab.huelle });
      continue;
    }
    if (r.alter >= RAKETE.leben) { E.verpufft.push({ x: r.x, y: r.y, schwer: true, rakete: true }); continue; }
    bleiben.push(r);
  }
  welt.raketen = bleiben;
}

