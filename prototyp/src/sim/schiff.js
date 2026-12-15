// ZWECK: Ein Schiff als reine Daten und sein Bewegungsschritt (Schub, Ruder, Trägheit, Rutschen in der Kurve).
// LIEFERT: erstelleSchiff({ id, typ, x, y, kurs, seite }) → Schiffsdaten (nur Zahlen/Texte, kopierbar)
//          schrittSchiff(schiff, dt) · tempoLaengs(schiff) · tempoQuer(schiff) · TYP(schiff)
//          wendeRadius(typ, fahrt) → m bei hartem Ruder · drehVoll(typ, fahrt) → rad/s bei hartem Ruder
// MODELL: Das Tempo ist ein Vektor in der Welt (vx, vy). Der Antrieb schiebt nur längs, eine Querdämpfung bremst nur
//         seitlich. Dreht sich der Bug, zeigt der alte Schwung kurz schräg → das Schiff rutscht in der Kurve nach außen.
//         Das Ruder fährt langsam auf ruderSoll, die Drehrate folgt dem Ruder mit Verzögerung (drehTraegheit).
//         Der Wendekreis wächst mit dem Tempo: langsam = eng, volle Fahrt = weit.
// TEMPO (S2b): Fährt der Autopilot, kann er mit tempoGrenze vor engen Kurven Fahrt wegnehmen (route.js).
// RUDER (S2): ruderSoll ist stufenlos (−1 … +1). Von Hand setzt ein Ruder-Befehl ihn auf eine der fünf Stufen
//         (ruderStufe), der Autopilot (route.js) setzt ihn stufenlos — WARUM: mit nur fünf Stufen würde er pendeln.
// REGEL: vorX/vorY/vorKurs = Lage vor dem letzten Schritt; die Grafik blendet damit zwischen zwei Schritten weich über.

import { SCHIFFSTYPEN } from './schiffstypen.js';
import { erstelleWaffen } from './waffen.js';
import { erstelleSchaden } from './schaden.js';
import { erstelleRaketen } from './raketen.js';

const ZWEI_PI = Math.PI * 2;
const klemme = (v, a, b) => (v < a ? a : v > b ? b : v);

export const TYP = (schiff) => SCHIFFSTYPEN[schiff.typ];

export function erstelleSchiff({ id, typ = 'kreuzer', x = 0, y = 0, kurs = 0, seite = 'spieler' }) {
  if (!SCHIFFSTYPEN[typ]) throw new Error('Unbekannter Schiffstyp: ' + typ);
  return {
    id, typ, seite,
    x, y, kurs,                  // m, m, rad (0 = Norden, im Uhrzeigersinn)
    vx: 0, vy: 0,                // m/s in der Welt
    drehrate: 0,                 // rad/s, positiv = nach rechts
    ruder: 0,                    // Ist-Ausschlag −1 … +1
    ruderSoll: 0,                // Soll-Ausschlag −1 … +1 (Hand: Stufe, Autopilot: stufenlos)
    ruderStufe: 0,               // letzter Hand-Befehl −2 … +2
    schubStufe: 0,               // Befehl 0 … 3
    route: [],                   // Wegpunkte [{ x, y }], der erste ist das aktuelle Ziel (S2)
    routeAnflug: false,          // true, sobald das aktuelle Ziel einmal vor dem Bug lag (für „vorbeigefahren“)
    routeGerade: false,          // Ziel liegt im eigenen Wendekreis → erst geradeaus (route.js, mit Schaltabstand)
    routeDrehen: false,          // S4b: hält an und dreht auf der Stelle zum Ziel (route.js 7)
    routeFrisch: false,          // S4b: erster Punkt frisch gesetzt, Bug zeigt noch nicht hin (naher Punkt wird nicht sofort abgehakt)
    routeVonX: x, routeVonY: y,  // Anfang der aktuellen Strecke (voriger Wegpunkt oder Ort beim Setzen der Route)
    tempoGrenze: null,           // m/s, die der Autopilot vor Kurven höchstens zulässt (null = Stufentempo gilt)
    kursSoll: null,              // S4: Kurs-Autopilot (Befehl 'kurs', z. B. von der KI) — null = aus
    vorX: x, vorY: y, vorKurs: kurs,
    waffen: erstelleWaffen(typ), // S3: Breitseiten + Bug (waffen.js)
    treffer: 0, schadenErhalten: 0, // S3: erhaltene Treffer
    zielId: null,                // S6: gewähltes Ziel (Befehl 'ziel'), null = Waffen wählen selbst
    raketen: erstelleRaketen(typ), // S6: { vorrat, pause } oder null (nur Kreuzer)
    ...erstelleSchaden(typ),     // S4: huelle, huelleMax, schild, schildMax, schildUhr, zerstoert (schaden.js)
  };
}

/** Tempo in Bugrichtung (m/s, negativ = rückwärts). */
export function tempoLaengs(s) {
  return s.vx * Math.sin(s.kurs) + s.vy * Math.cos(s.kurs);
}

/** Seitwärts-Rutschen (m/s, positiv = nach rechts). */
export function tempoQuer(s) {
  return s.vx * Math.cos(s.kurs) - s.vy * Math.sin(s.kurs);
}

/** Wendekreis-Radius bei hartem Ruder und gegebener Fahrt (ohne das Rutschen, das ihn etwas weiter macht). */
export function wendeRadius(t, fahrt) {
  const vMax = t.tempo[t.tempo.length - 1];
  return t.wendeRadius[0] + (t.wendeRadius[1] - t.wendeRadius[0]) * klemme(fahrt / vMax, 0, 1);
}

/** Drehrate bei hartem Ruder und gegebener Fahrt (rad/s, eingeschwungen). */
export function drehVoll(t, fahrt) {
  // S4b: Manövrierdüsen wirken im Stand voll und blenden bis drehMinBis aus — WARUM: im Stand soll das Schiff auf der
  // Stelle drehen, bei Fahrt aber den weiten Wendekreis behalten (Fahrgefühl S1).
  const v = Math.max(0, fahrt);
  return Math.max(t.drehMin * klemme(1 - v / t.drehMinBis, 0, 1), v / wendeRadius(t, v), 1e-4);
}

export function schrittSchiff(s, dt) {
  const t = TYP(s);
  s.vorX = s.x; s.vorY = s.y; s.vorKurs = s.kurs;

  // 1) Ruder fährt mit begrenztem Tempo auf den Soll-Ausschlag
  s.ruder += klemme(klemme(s.ruderSoll, -1, 1) - s.ruder, -t.ruderTempo * dt, t.ruderTempo * dt);

  // 2) Tempo zerlegen: längs (Bug) und quer (rechts)
  const fx = Math.sin(s.kurs), fy = Math.cos(s.kurs);   // Bugrichtung
  const rx = Math.cos(s.kurs), ry = -Math.sin(s.kurs);  // rechte Seite
  let laengs = s.vx * fx + s.vy * fy;
  let quer = s.vx * rx + s.vy * ry;

  // 3) Antrieb: längs auf das Stufentempo zu (oder die Kurven-Tempogrenze des Autopiloten), mit begrenzter Beschleunigung
  const soll = s.tempoGrenze === null ? t.tempo[s.schubStufe] : Math.min(t.tempo[s.schubStufe], s.tempoGrenze);
  const diff = soll - laengs;
  const a = diff > 0 ? t.beschleunigung : t.verzoegerung;
  laengs += klemme(diff, -a * dt, a * dt);

  // 4) Querdämpfung: das Rutschen klingt ab (exakt für jede Schrittweite)
  quer *= Math.exp(-t.querDaempfung * dt);

  s.vx = laengs * fx + quer * rx;
  s.vy = laengs * fy + quer * ry;

  // 5) Drehen: Soll-Drehrate aus Ruder und Tempo, Ist-Drehrate folgt träge
  const drehSoll = s.ruder * drehVoll(t, laengs);
  s.drehrate += (drehSoll - s.drehrate) * (1 - Math.exp(-dt / t.drehTraegheit));

  // 6) Lage fortschreiben
  s.kurs = (s.kurs + s.drehrate * dt) % ZWEI_PI;
  if (s.kurs < 0) s.kurs += ZWEI_PI;
  s.x += s.vx * dt;
  s.y += s.vy * dt;
}
