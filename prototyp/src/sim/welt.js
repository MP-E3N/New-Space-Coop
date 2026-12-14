// ZWECK: Der ganze Spielzustand als Daten und der feste Simulationsschritt.
// LIEFERT: erstelleWelt({ seed }) → welt · befehl(welt, b) · schritt(welt) · schiffMitId(welt, id) · kopiereWelt(welt)
// BEFEHLE (die einzige Art, wie Spieler/KI die Welt ändern — WARUM: später schicken Mitspieler genau diese an den Gastgeber):
//          { schiff: id, art: 'schub',  stufe: 0..3 }
//          { schiff: id, art: 'ruder',  stufe: -2..2 }        — Hand am Ruder: beendet eine laufende Route
//          { schiff: id, art: 'route',  punkte: [{ x, y }, …], anhaengen: bool }
//                                                             — neue Route (oder anhängen); Punkte außerhalb der Karte
//                                                               werden an den Rand gesetzt; bei STOPP geht der Schub auf HALB
//          { schiff: id, art: 'routeLoeschen' }               — Route weg, Ruder Mitte
//          Befehle werden gesammelt und am Anfang des nächsten Schritts in fester Reihenfolge angewendet.
// WAFFEN (S3): feuern automatisch (waffen.js). welt.geschosse = fliegende Geschosse, welt.ereignisse = Schüsse/Treffer
//          NUR des letzten Schritts (die Grafik übernimmt sie nach jedem Schritt). S3-Ziel: ein stehendes Zielschiff (id 2).
// REGEL: kein Three.js, kein DOM, kein Math.random, keine Uhrzeit. Gleiche Befehle in gleichen Schritten → gleiche Welt.

import { DT, SCHUB_STUFEN, KARTE_HALB, ruderAusschlag } from './konstanten.js';
import { erstelleZufall } from './zufall.js';
import { erstelleSchiff, schrittSchiff } from './schiff.js';
import { steuereRoute, ROUTE } from './route.js';
import { schrittWaffen } from './waffen.js';

/** S3: stehendes Zielschiff schräg rechts voraus — WARUM schräg: zu Beginn liegt es in keinem Fächer, man muss drehen. */
export const ZIELSCHIFF = Object.freeze({ id: 2, x: 2600, y: 3200, kurs: 300 * Math.PI / 180 });

export function erstelleWelt({ seed = 1, zielschiff = true } = {}) {
  const welt = {
    tick: 0,
    zeit: 0,
    zufall: erstelleZufall(seed),
    schiffe: [],
    eingang: [],
    geschosse: [],
    ereignisse: { schuesse: [], treffer: [], verpufft: [] },
  };
  welt.schiffe.push(erstelleSchiff({ id: 1, typ: 'kreuzer', x: 0, y: 0, kurs: 0, seite: 'spieler' }));
  if (zielschiff) {
    const z = erstelleSchiff({ ...ZIELSCHIFF, typ: 'kreuzer', seite: 'ziel' });
    z.waffen = []; // S3: Zielscheibe schießt nicht zurück (S4: KI-Gegner)
    welt.schiffe.push(z);
  }
  return welt;
}

export const schiffMitId = (welt, id) => welt.schiffe.find((s) => s.id === id) ?? null;

const ganzImBereich = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
const punktOk = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);
const aufKarte = (v) => Math.max(-KARTE_HALB, Math.min(KARTE_HALB, v));

/** Nimmt einen Befehl entgegen. Ungültige Befehle werden verworfen (false), damit Fremdeingaben nichts kaputt machen. */
export function befehl(welt, b) {
  if (!b || !schiffMitId(welt, b.schiff)) return false;
  let sauber = null;
  if (b.art === 'schub' && ganzImBereich(b.stufe, 0, SCHUB_STUFEN.length - 1)) sauber = { schiff: b.schiff, art: b.art, stufe: b.stufe };
  else if (b.art === 'ruder' && ganzImBereich(b.stufe, -2, 2)) sauber = { schiff: b.schiff, art: b.art, stufe: b.stufe };
  else if (b.art === 'routeLoeschen') sauber = { schiff: b.schiff, art: b.art };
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
  if (!s) return;
  if (b.art === 'schub') s.schubStufe = b.stufe;
  else if (b.art === 'ruder') {
    s.ruderStufe = b.stufe;
    s.ruderSoll = ruderAusschlag(b.stufe);
    s.route = []; s.routeAnflug = false; s.tempoGrenze = null;
  } else if (b.art === 'routeLoeschen') {
    s.route = []; s.routeAnflug = false; s.tempoGrenze = null;
    s.ruderStufe = 0; s.ruderSoll = 0;
  } else if (b.art === 'route') {
    if (!b.anhaengen || !s.route.length) { s.route = []; s.routeAnflug = false; s.routeGerade = false; s.routeVonX = s.x; s.routeVonY = s.y; }
    s.route.push(...b.punkte.map((p) => ({ ...p })));
    if (s.route.length > ROUTE.maxPunkte) s.route.length = ROUTE.maxPunkte;
    s.ruderStufe = 0;
    if (s.schubStufe === 0) s.schubStufe = 2; // „fahr dorthin“ heißt: losfahren
  }
}

export function schritt(welt) {
  const eingang = welt.eingang;
  welt.eingang = [];
  for (const b of eingang) wendeAn(welt, b);
  for (const s of welt.schiffe) {
    steuereRoute(s);
    schrittSchiff(s, DT);
  }
  schrittWaffen(welt);
  welt.tick += 1;
  welt.zeit = welt.tick * DT;
}

/** Tiefe Kopie (nur Daten) — für Tests und später für den Versand an Mitspieler. */
export const kopiereWelt = (welt) => structuredClone(welt);
