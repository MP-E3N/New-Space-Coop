// ZWECK: Der ganze Spielzustand als Daten und der feste Simulationsschritt.
// LIEFERT: erstelleWelt({ seed, gegner, schwierigkeit, lage }) → welt · befehl(welt, b) · schritt(welt) · schiffMitId(welt, id)
//          kopiereWelt(welt) · neustart(welt, { seed, gegner, schwierigkeit, lage }) (S4: setzt dieselbe Welt zurück, welt.runde + 1)
//          gegner: 'ki' (S4: KI-Gegner, im Spiel) · 'ziel' (S3: stehendes Zielschiff, für Tests) · 'keiner'
//          lage (S5, nur bei gegner 'ki'): 'duell' (Standard, wie S4) · 'fregatten' · 'verband' — siehe LAGEN
// BEFEHLE (die einzige Art, wie Spieler/KI die Welt ändern — WARUM: später schicken Mitspieler genau diese an den Gastgeber):
//          { schiff: id, art: 'schub',  stufe: 0..3 }
//          { schiff: id, art: 'ruder',  stufe: -2..2 }        — Hand am Ruder: beendet eine laufende Route
//          { schiff: id, art: 'route',  punkte: [{ x, y }, …], anhaengen: bool }
//                                                             — neue Route (oder anhängen); Punkte außerhalb der Karte
//                                                               werden an den Rand gesetzt; bei STOPP geht der Schub auf HALB
//          { schiff: id, art: 'routeLoeschen' }               — Route weg, Ruder Mitte
//          { schiff: id, art: 'kurs', kurs: rad }             — S4: Kurs halten (Kurs-Autopilot; die KI lenkt so)
//          { schiff: id, art: 'ziel', ziel: id | null }       — S6: Ziel wählen / abwählen (Waffen nehmen es bevorzugt)
//          { schiff: id, art: 'rakete' }                      — S6: Rakete auf das gewählte Ziel (raketen.js)
//          Zerstörte Schiffe nehmen keine Befehle mehr an.
//          Befehle werden gesammelt und am Anfang des nächsten Schritts in fester Reihenfolge angewendet.
// SCHADEN/KI (S4): schaden.js (Schild, Hülle, welt.ende), ki.js (Gegner gibt Befehle wie ein Spieler).
// WAFFEN (S3): feuern automatisch (waffen.js). welt.geschosse = fliegende Geschosse, welt.ereignisse = Schüsse/Treffer
//          NUR des letzten Schritts (die Grafik übernimmt sie nach jedem Schritt). S3-Ziel: ein stehendes Zielschiff (id 2).
// S6: welt.raketen = fliegende Raketen (raketen.js). welt.ereignisse wird am Anfang jedes Schritts geleert und sammelt
//          schuesse, treffer, verpufft, zerstoert, raketenStarts, abgefangen. Ein gewähltes Ziel, das zerstört ist, wird abgewählt.
// REGEL: kein Three.js, kein DOM, kein Math.random, keine Uhrzeit. Gleiche Befehle in gleichen Schritten → gleiche Welt.

import { DT, SCHUB_STUFEN, KARTE_HALB, ruderAusschlag } from './konstanten.js';
import { erstelleZufall } from './zufall.js';
import { erstelleSchiff, schrittSchiff } from './schiff.js';
import { steuereRoute, steuereKurs, ROUTE } from './route.js';
import { schrittWaffen } from './waffen.js';
import { schrittSchilde, pruefeEnde } from './schaden.js';
import { steuereKi, erstelleKi, SCHWIERIGKEIT } from './ki.js';
import { starteRakete, schrittRaketen } from './raketen.js';

const leereEreignisse = () => ({ schuesse: [], treffer: [], verpufft: [], zerstoert: [], raketenStarts: [], abgefangen: [] });

/** S3: stehendes Zielschiff schräg rechts voraus — WARUM schräg: zu Beginn liegt es in keinem Fächer, man muss drehen. */
export const ZIELSCHIFF = Object.freeze({ id: 2, x: 2600, y: 3200, kurs: 300 * Math.PI / 180 });
/** S4: KI-Gegner startet gut 9 km entfernt, rechts voraus, mit Kurs ungefähr auf den Spieler zu. */
export const GEGNER_START = Object.freeze({ id: 2, x: 2500, y: 9000, kurs: 195 * Math.PI / 180 });

/** S5: Gefechtslagen (Knopf LAGE). Die Fregatten starten links und rechts voraus, weiter auseinander als der Kreuzer.
 *  WARUM verteilt: Sie kämpfen einzeln und sollen aus verschiedenen Richtungen kommen; schneller sind sie ohnehin zuerst da.
 *  Die Reihenfolge der Ids ist fest (2, 3, 4) — Gleichlauf. */
const F_LINKS = Object.freeze({ typ: 'fregatte', x: -5500, y: 8000, kurs: 150 * Math.PI / 180 });
const F_RECHTS = Object.freeze({ typ: 'fregatte', x: 7500, y: 6000, kurs: 230 * Math.PI / 180 });
export const LAGEN = Object.freeze({
  duell: Object.freeze({ name: 'DUELL', schiffe: [{ ...GEGNER_START, typ: 'kreuzer' }] }),
  fregatten: Object.freeze({ name: '2 FREGATTEN', schiffe: [F_LINKS, F_RECHTS] }),
  verband: Object.freeze({ name: 'KREUZER + 2 FREGATTEN', schiffe: [{ ...GEGNER_START, typ: 'kreuzer' }, F_LINKS, F_RECHTS] }),
});

export function erstelleWelt({ seed = 1, gegner = 'ziel', schwierigkeit = 'normal', lage = 'duell' } = {}) {
  const welt = {
    runde: 1,
    schwierigkeit: SCHWIERIGKEIT[schwierigkeit] ? schwierigkeit : 'normal',
    lage: gegner === 'ki' ? (LAGEN[lage] ? lage : 'duell') : null, // S5
    ende: null,              // S4: { sieger: 'spieler' | 'gegner', zeit }
    tick: 0,
    zeit: 0,
    zufall: erstelleZufall(seed),
    schiffe: [],
    eingang: [],
    geschosse: [],
    raketen: [],             // S6
    raketenZaehler: 0,       // S6: fortlaufende Raketen-Ids
    ereignisse: leereEreignisse(),
  };
  welt.schiffe.push(erstelleSchiff({ id: 1, typ: 'kreuzer', x: 0, y: 0, kurs: 0, seite: 'spieler' }));
  if (gegner === 'ziel') {
    const z = erstelleSchiff({ ...ZIELSCHIFF, typ: 'kreuzer', seite: 'ziel' });
    z.waffen = []; // S3: Zielscheibe schießt nicht zurück
    welt.schiffe.push(z);
  } else if (gegner === 'ki') {
    const W = SCHWIERIGKEIT[welt.schwierigkeit];
    LAGEN[welt.lage].schiffe.forEach((p, i) => {
      const g = erstelleSchiff({ id: 2 + i, typ: p.typ, x: p.x, y: p.y, kurs: p.kurs, seite: 'gegner' });
      g.ki = erstelleKi(i * 0.35);
      g.nachladeFaktor = W.nachlade; g.streuFaktor = W.streu;
      g.huelle = g.huelleMax = Math.round(g.huelleMax * W.huelle);
      g.schubStufe = 3;
      welt.schiffe.push(g);
    });
  }
  return welt;
}

/** S4: Neustart IN derselben Welt (Bedienung, Grafik und Eingabe halten eine Referenz darauf). */
export function neustart(welt, optionen = {}) {
  const runde = (welt.runde ?? 1) + 1;
  const neu = erstelleWelt(optionen);
  for (const k of Object.keys(welt)) delete welt[k];
  Object.assign(welt, neu, { runde });
  return welt;
}

export const schiffMitId = (welt, id) => welt.schiffe.find((s) => s.id === id) ?? null;

const ganzImBereich = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
const punktOk = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);
const aufKarte = (v) => Math.max(-KARTE_HALB, Math.min(KARTE_HALB, v));

/** Nimmt einen Befehl entgegen. Ungültige Befehle werden verworfen (false), damit Fremdeingaben nichts kaputt machen. */
export function befehl(welt, b) {
  if (!b || !schiffMitId(welt, b.schiff) || schiffMitId(welt, b.schiff).zerstoert) return false;
  let sauber = null;
  if (b.art === 'schub' && ganzImBereich(b.stufe, 0, SCHUB_STUFEN.length - 1)) sauber = { schiff: b.schiff, art: b.art, stufe: b.stufe };
  else if (b.art === 'ruder' && ganzImBereich(b.stufe, -2, 2)) sauber = { schiff: b.schiff, art: b.art, stufe: b.stufe };
  else if (b.art === 'routeLoeschen' || b.art === 'rakete') sauber = { schiff: b.schiff, art: b.art };
  else if (b.art === 'ziel' && (b.ziel === null || Number.isInteger(b.ziel))) sauber = { schiff: b.schiff, art: b.art, ziel: b.ziel };
  else if (b.art === 'kurs' && Number.isFinite(b.kurs)) sauber = { schiff: b.schiff, art: b.art, kurs: ((b.kurs % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) };
  else if (b.art === 'route' && Array.isArray(b.punkte) && b.punkte.length >= 1 && b.punkte.length <= ROUTE.maxPunkte
    && b.punkte.every(punktOk)) {
    sauber = { schiff: b.schiff, art: b.art, anhaengen: b.anhaengen === true,
      punkte: b.punkte.map((p) => ({ x: aufKarte(p.x), y: aufKarte(p.y) })) };
  }
  if (!sauber) return false;
  welt.eingang.push(sauber);
  return true;
}

function wendeAn(welt, b) {
  const s = schiffMitId(welt, b.schiff);
  if (!s || s.zerstoert) return;
  if (b.art === 'ziel') { // S6: nur heile Gegner; alles andere wählt ab
    const z = b.ziel === null ? null : schiffMitId(welt, b.ziel);
    s.zielId = z && !z.zerstoert && z.seite !== s.seite ? z.id : null;
    return;
  }
  if (b.art === 'rakete') { starteRakete(welt, s); return; }
  if (b.art !== 'schub') s.kursSoll = null; // Ruder, Route oder neuer Kurs: der alte Kurs-Autopilot endet
  if (b.art === 'schub') s.schubStufe = b.stufe;
  else if (b.art === 'kurs') {
    s.kursSoll = b.kurs;
    s.route = []; s.routeAnflug = false; s.tempoGrenze = null;
  } else if (b.art === 'ruder') {
    s.ruderStufe = b.stufe;
    s.ruderSoll = ruderAusschlag(b.stufe);
    s.route = []; s.routeAnflug = false; s.tempoGrenze = null;
  } else if (b.art === 'routeLoeschen') {
    s.route = []; s.routeAnflug = false; s.tempoGrenze = null;
    s.ruderStufe = 0; s.ruderSoll = 0;
  } else if (b.art === 'route') {
    if (!b.anhaengen || !s.route.length) {
      s.route = []; s.routeAnflug = false; s.routeGerade = false; s.routeVonX = s.x; s.routeVonY = s.y;
      s.routeDrehen = false; s.routeFrisch = true; // S4b
    }
    s.route.push(...b.punkte.map((p) => ({ ...p })));
    if (s.route.length > ROUTE.maxPunkte) s.route.length = ROUTE.maxPunkte;
    s.ruderStufe = 0;
    if (s.schubStufe === 0) s.schubStufe = 2; // „fahr dorthin“ heißt: losfahren
  }
}

export function schritt(welt) {
  welt.ereignisse = leereEreignisse(); // S6: hier statt in schrittWaffen — Raketenstarts kommen schon aus den Befehlen
  const eingang = welt.eingang;
  welt.eingang = [];
  for (const b of eingang) wendeAn(welt, b);
  steuereKi(welt, befehl); // Befehle der KI gelten ab dem nächsten Schritt, wie die des Spielers
  for (const s of welt.schiffe) {
    steuereRoute(s);
    steuereKurs(s);
    schrittSchiff(s, DT);
  }
  schrittWaffen(welt);
  schrittRaketen(welt);
  schrittSchilde(welt);
  pruefeEnde(welt);
  for (const s of welt.schiffe) { // S6: zerstörtes Ziel abwählen
    if (s.zielId != null && !(schiffMitId(welt, s.zielId)?.zerstoert === false)) s.zielId = null;
  }
  welt.tick += 1;
  welt.zeit = welt.tick * DT;
}

/** Tiefe Kopie (nur Daten) — für Tests und später für den Versand an Mitspieler. */
export const kopiereWelt = (welt) => structuredClone(welt);
