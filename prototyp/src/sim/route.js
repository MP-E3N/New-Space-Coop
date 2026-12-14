// ZWECK: Autopilot für Wegpunkte (S2). Lenkt das Schiff die Route ab und nimmt vor engen Kurven Fahrt weg.
// LIEFERT: steuereRoute(schiff) — einmal je Sim-Schritt VOR schrittSchiff aufrufen · ROUTE (Einstellwerte)
//          steuereKurs(schiff) — S4: hält schiff.kursSoll mit demselben Lenkregler (ohne Route), z. B. für die KI
//          kurvenPlan(schiff) → [{ i, winkel, tempo }] (für Tests/Anzeige: geplantes Kurventempo je Ecke)
// WIE:
//  1) Ziel = erster Wegpunkt. Peilung zum Ziel → Kursfehler.
//  2) TEMPO (S2b, Nutzer: „soll die Geschwindigkeit anpassen, um die Kurve nachvollziehbar zu fliegen, ohne jedes Mal einen
//     Halbkreis um den Wegpunkt“): Für jede Ecke wird ein Kurventempo geplant — so langsam, dass der Bogen höchstens die
//     Hälfte der kürzeren anliegenden Strecke braucht, nie langsamer als ROUTE.kurveMin (es hält nicht an). Rechtzeitig
//     davor wird gebremst (Bremsweg aus der Verzögerung des Schiffs). Muss das Schiff erst zum Ziel eindrehen, gilt
//     dasselbe: so langsam, dass der Wendekreis das Ziel erreicht. Das Ergebnis ist schiff.tempoGrenze (null = keine).
//     Der Spieler wählt mit dem Schub weiter das Reisetempo; schneller als seine Stufe fährt der Autopilot nie.
//  3) Ruderlegepunkt (wie in der Seefahrt): Vor einer Ecke wird schon VOR dem Wegpunkt auf den nächsten umgeschaltet,
//     umso früher, je weiter der Wendekreis und je schärfer die Ecke. NUR wenn der Bug schon aufs Ziel zeigt und höchstens
//     eine halbe Folgestrecke vorher — WARUM (Nutzer-Fund S2b): sonst hakte ein per Umschalt angehängter Punkt den
//     vorherigen sofort ab, und das Schiff übersprang Wegpunkte.
//  4) Lenken: gewünschte Drehrate ∝ Kursfehler (gedeckelt durch hartes Ruder), dazu Dämpfung über die Ist-Drehrate.
//     WARUM Dämpfung: Ruder und Drehung sind träge; ohne Gegenruder vor dem Ziel-Kurs schießt das Schiff über und pendelt.
//  5) Liegt das Ziel trotzdem im eigenen Wendekreis, fährt es langsam geradeaus, bis das Ziel außerhalb liegt, und dreht dann.
//  6) Erreicht: näher als ROUTE.annahme, ODER vorbeigefahren (lag schon einmal vorn, jetzt seitlich/hinten und nah).
//  7) DREHEN AUF DER STELLE (S4b, Nutzer: „Wegpunkt nah am Schiff wird ignoriert, das Schiff soll sich auf der Stelle drehen“):
//     a) Liegt das Ziel so nah neben/hinter dem Schiff, dass es selbst mit Kurventempo nicht in den Wendekreis passt, nimmt
//        der Autopilot alle Fahrt weg (tempoGrenze 0) und dreht mit den Manövrierdüsen auf der Stelle, bis der Bug hinzeigt.
//     b) Frisch gesetzter Punkt näher als ROUTE.annahme: Er gilt erst als erreicht, wenn der Bug hinzeigt — vorher wurde er
//        sofort abgehakt und es passierte nichts. So heißt „Klick dicht neben das Schiff“: dreh dich dorthin.
// REGEL: nur Daten der Welt, kein Zufall. Nach dem letzten Wegpunkt: Ruder Mitte, keine Tempogrenze, geradeaus weiter.

import { TYP, tempoLaengs, wendeRadius, drehVoll } from './schiff.js';

export const ROUTE = Object.freeze({
  maxPunkte: 20,
  annahme: 200,          // m: so nah gilt ein Wegpunkt als erreicht
  vorbei: 600,           // m: „vorbeigefahren“ zählt nur innerhalb dieses Abstands
  zeitKurs: 6,           // s: Kursfehler / zeitKurs = gewünschte Drehrate (kleiner = giftiger)
  daempfung: 1.6,        // Gegenruder je Drehraten-Abweichung
  ecke: 1.0,             // Anteil des vollen Ruderlegepunkts (1 = Bogen berührt beide Strecken) — S2c: voll, Kurve vorplanen
  eckeMax: 1.2,          // × Wendekreis-Radius: höchstens so früh umschalten
  verzug: 3.5,           // s: Ruder (2,5 s bis HART) und Drehträgheit → um Fahrt × verzug früher umschalten
  rutschen: 1.05,        // der echte Bogen ist durch das Rutschen etwas weiter als der Rechenwert
  anflug: 0.8,           // rad (≈ 45°): erst wenn der Bug so genau aufs Ziel zeigt, darf vor dem Punkt umgeschaltet werden
  folgeAnteil: 0.6,      // höchstens so viel der nächsten Strecke darf der Bogen vor dem Punkt beginnen
  bogenAnteil: 0.5,      // der Kurvenbogen darf höchstens diesen Anteil der kürzeren Strecke an der Ecke verbrauchen
  kurveMin: 20,          // m/s: langsamer wird für eine Kurve nie gefahren (das Schiff soll nicht anhalten)
  bremsReserve: 0.8,     // mit diesem Anteil der echten Verzögerung wird der Bremsweg geplant
  eckeAb: 0.17,          // rad (≈ 10°): flachere Ecken brauchen keine Tempoplanung
  kreisReserve: 0.8,     // beim Eindrehen: Wendekreis höchstens 80 % des Kreises, der das Ziel gerade noch trifft
  drehenAb: 0.6,         // rad (≈ 35°): Drehen auf der Stelle erst, wenn das Ziel mindestens so weit neben dem Bug liegt (S4b)
  drehenBis: 0.12,       // rad (≈ 7°): bis hierhin wird auf der Stelle gedreht, dann geht es los
});

const klemme = (v, a, b) => (v < a ? a : v > b ? b : v);
const kurzWinkel = (d) => {
  d = (d + Math.PI) % (Math.PI * 2);
  if (d < 0) d += Math.PI * 2;
  return d - Math.PI;
};
/** Peilung von a nach b als Kurs (0 = Norden, im Uhrzeigersinn). */
const peilung = (ax, ay, bx, by) => Math.atan2(bx - ax, by - ay);
const abstand = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);

/** Höchste Fahrt, bei der der Wendekreis (mit Rutschen) nicht größer als r ist. */
function tempoFuerRadius(t, r) {
  const vMax = t.tempo[t.tempo.length - 1];
  return klemme((r / ROUTE.rutschen - t.wendeRadius[0]) / (t.wendeRadius[1] - t.wendeRadius[0]), 0, 1) * vMax;
}

/** Geplantes Kurventempo und Bogenlänge vor dem Punkt für jede Ecke der Route (Ecke i = am Wegpunkt i). */
export function kurvenPlan(s) {
  const t = TYP(s), r = s.route, plan = [];
  for (let i = 0; i < r.length - 1; i++) {
    const a = r[i], b = r[i + 1];
    const vonX = i === 0 ? s.x : r[i - 1].x, vonY = i === 0 ? s.y : r[i - 1].y;
    const rein = peilung(vonX, vonY, a.x, a.y), raus = peilung(a.x, a.y, b.x, b.y);
    const winkel = Math.abs(kurzWinkel(raus - rein));
    if (winkel < ROUTE.eckeAb) continue;
    // Strecke hinein: ganze Strecke vom vorigen Punkt (bei i = 0: vom Start der Strecke), nicht der schrumpfende Rest
    const lRein = i === 0 ? abstand(s.routeVonX, s.routeVonY, a.x, a.y) : abstand(r[i - 1].x, r[i - 1].y, a.x, a.y);
    const lRaus = abstand(a.x, a.y, b.x, b.y);
    const halbTan = Math.tan(Math.min(winkel, 2.8) / 2);
    const rMax = ROUTE.bogenAnteil * Math.min(lRein, lRaus) / halbTan;
    const tempo = Math.max(ROUTE.kurveMin, tempoFuerRadius(t, rMax));
    // So weit vor dem Punkt beginnt der Bogen — mit denselben Deckeln wie beim echten Umschalten (umschaltAbstand),
    // WARUM: ohne Deckel lag der Bogenbeginn bei Haarnadelkurven 1,5 km vorher, und das Schiff kroch so lange mit Kurventempo
    const vorlauf = bogenVorlauf(wendeRadius(t, tempo) * ROUTE.rutschen, tempo, winkel, lRaus);
    plan.push({ i, winkel, tempo, vorlauf });
  }
  return plan;
}

/** Tempogrenze für jetzt: Bremskurve vor allen geplanten Ecken + Eindrehen zum aktuellen Ziel. null = keine. */
function tempoGrenze(s, t, rel, dist, imKreis) {
  const reise = t.tempo[s.schubStufe];
  const a = t.verzoegerung * ROUTE.bremsReserve;
  let grenze = reise;

  // Ecken voraus: Weg entlang der Route bis zum Bogenbeginn, dann darf jetzt höchstens √(v² + 2·a·s) gefahren werden
  const r = s.route;
  let weg = dist, bis = 0;
  for (const e of kurvenPlan(s)) {
    for (; bis < e.i; bis++) weg += abstand(r[bis].x, r[bis].y, r[bis + 1].x, r[bis + 1].y);
    const v = Math.sqrt(e.tempo * e.tempo + 2 * a * Math.max(0, weg - e.vorlauf));
    if (v < grenze) grenze = v;
  }

  // Eindrehen zum aktuellen Ziel: die strengere von zwei Grenzen, solange noch gedreht werden muss.
  //  a) Kreis durch Schiff (tangential zum Bug) und Ziel, mit Reserve — sonst ist das Ziel unerreichbar und das Schiff kreist darum.
  //  b) wie eine Ecke am eigenen Standort: der Bogen darf höchstens bogenAnteil des Restwegs verbrauchen — WARUM: (a) allein
  //     erlaubt bei großem Drehwinkel volle Fahrt auf einem riesigen Bogen; das Schiff kam dann so schräg an, dass die nächste
  //     Ecke zur Haarnadel wurde. So dreht es eng und langsam und beschleunigt erst auf der Geraden.
  if (Math.abs(rel) > ROUTE.eckeAb && dist > ROUTE.annahme * 2) {
    const winkel = Math.abs(rel);
    const kreis = winkel < Math.PI / 2 ? ROUTE.kreisReserve * dist / (2 * Math.sin(winkel)) : Infinity;
    const rMax = Math.min(kreis, ROUTE.bogenAnteil * dist / Math.tan(Math.min(winkel, 2.8) / 2));
    const v = Math.max(ROUTE.kurveMin, tempoFuerRadius(t, rMax));
    if (v < grenze) grenze = v;
  }
  if (imKreis) grenze = Math.min(grenze, ROUTE.kurveMin);

  return grenze < reise - 0.01 ? Math.max(Math.min(ROUTE.kurveMin, reise), grenze) : null;
}

/** Abstand, ab dem auf den nächsten Wegpunkt umgeschaltet wird (Ruderlegepunkt). */
function umschaltAbstand(s, fahrt, radius, rel) {
  if (s.route.length < 2 || Math.abs(rel) > ROUTE.anflug) return ROUTE.annahme;
  const [a, b] = s.route;
  const rein = peilung(s.x, s.y, a.x, a.y), raus = peilung(a.x, a.y, b.x, b.y);
  return klemme(bogenVorlauf(radius, fahrt, Math.abs(kurzWinkel(raus - rein)), abstand(a.x, a.y, b.x, b.y)), ROUTE.annahme, Infinity);
}

/** So weit vor der Ecke wird eingelenkt (Ruderlegepunkt + Ruderverzug), gedeckelt. Für Planung UND Umschalten (S2c):
 *  WARUM eine Rechnung: sonst bremst der Plan auf eine andere Stelle hin, als dann wirklich eingelenkt wird. */
function bogenVorlauf(radius, fahrt, winkel, lRaus) {
  const w = Math.min(winkel, 2.6); // > 150° wie 150° (tan läuft sonst weg)
  const voll = radius * Math.tan(w / 2) * ROUTE.ecke + fahrt * ROUTE.verzug * Math.min(1, w / (Math.PI / 2));
  return Math.min(voll, radius * ROUTE.eckeMax, lRaus * ROUTE.folgeAnteil);
}

function routeEnde(s) {
  s.ruderSoll = 0; s.ruderStufe = 0; s.tempoGrenze = null; s.routeAnflug = false; s.routeGerade = false;
  s.routeDrehen = false; s.routeFrisch = false;
}

export function steuereRoute(s) {
  if (!s.route.length) { s.tempoGrenze = null; return; }
  const t = TYP(s);
  const fahrt = Math.max(0, tempoLaengs(s));
  const radius = wendeRadius(t, fahrt) * ROUTE.rutschen;

  // Erreichte Wegpunkte abhaken (mehrere in einem Schritt möglich, falls sie dicht liegen)
  for (;;) {
    const z = s.route[0];
    const dist = abstand(s.x, s.y, z.x, z.y);
    const rel = kurzWinkel(peilung(s.x, s.y, z.x, z.y) - s.kurs);
    if (Math.abs(rel) < ROUTE.anflug) s.routeAnflug = true;
    if (Math.abs(rel) < 2 * ROUTE.drehenBis) s.routeFrisch = false; // Bug zeigt hin → ab jetzt normale Regeln
    const vorbei = s.routeAnflug && dist < ROUTE.vorbei && Math.abs(rel) > Math.PI / 2;
    if (dist > umschaltAbstand(s, fahrt, radius, rel) && !vorbei) break;
    // 7b) frisch gesetzter naher Punkt: erst hindrehen, dann abhaken
    if (s.routeFrisch && dist < ROUTE.annahme) { s.routeDrehen = true; break; }
    s.route.shift();
    s.routeAnflug = false; s.routeGerade = false; s.routeDrehen = false; s.routeFrisch = false;
    s.routeVonX = z.x; s.routeVonY = z.y;
    if (!s.route.length) { routeEnde(s); return; }
  }

  const z = s.route[0];
  const dist = abstand(s.x, s.y, z.x, z.y);
  const rel = kurzWinkel(peilung(s.x, s.y, z.x, z.y) - s.kurs);
  const voll = drehVoll(t, fahrt);
  let drehWunsch = klemme(rel / ROUTE.zeitKurs, -voll, voll);

  // 7a) Ziel passt nicht einmal mit Kurventempo in den Wendekreis → anhalten und auf der Stelle drehen
  if (!s.routeDrehen && Math.abs(rel) > ROUTE.drehenAb) {
    const rMin = wendeRadius(t, Math.min(ROUTE.kurveMin, fahrt)) * ROUTE.rutschen, seite = Math.sign(rel);
    const mx = s.x + Math.cos(s.kurs) * rMin * seite, my = s.y - Math.sin(s.kurs) * rMin * seite;
    if (abstand(z.x, z.y, mx, my) < rMin) s.routeDrehen = true;
  }
  if (s.routeDrehen) {
    if (Math.abs(rel) < ROUTE.drehenBis && !(dist < ROUTE.annahme)) s.routeDrehen = false;
    else {
      s.routeGerade = false;
      s.ruderSoll = klemme((drehWunsch + ROUTE.daempfung * (drehWunsch - s.drehrate)) / voll, -1, 1);
      s.tempoGrenze = 0;
      return;
    }
  }

  // Ziel im Wendekreis auf der Drehseite? Dann erst geradeaus (und langsam), sonst kreist das Schiff um den Punkt.
  // Mit Schaltabstand (rein unter 97 %, raus über 103 % des Radius) — WARUM: genau an der Kreisgrenze pendelte das Ruder.
  if (fahrt > 5 && Math.abs(rel) > 0.05) {
    const seite = Math.sign(rel);
    const mx = s.x + Math.cos(s.kurs) * radius * seite;   // Mittelpunkt des Wendekreises (rechts = +)
    const my = s.y - Math.sin(s.kurs) * radius * seite;
    const innen = abstand(z.x, z.y, mx, my) / radius;
    if (s.routeGerade ? innen > 1.03 : innen < 0.97) s.routeGerade = !s.routeGerade;
  } else s.routeGerade = false;
  const imKreis = s.routeGerade;
  if (imKreis) drehWunsch = 0;

  s.ruderSoll = klemme((drehWunsch + ROUTE.daempfung * (drehWunsch - s.drehrate)) / voll, -1, 1);
  s.tempoGrenze = tempoGrenze(s, t, rel, dist, imKreis);
}

/** S4: Kurs halten (Befehl 'kurs'). Gleicher Lenkregler wie beim Wegpunkt (Gegenruder gegen Überschießen), keine Tempogrenze. */
export function steuereKurs(s) {
  if (s.kursSoll === null || s.kursSoll === undefined || s.route.length) return;
  const voll = drehVoll(TYP(s), Math.max(0, tempoLaengs(s)));
  const rel = kurzWinkel(s.kursSoll - s.kurs);
  const drehWunsch = klemme(rel / ROUTE.zeitKurs, -voll, voll);
  s.ruderSoll = klemme((drehWunsch + ROUTE.daempfung * (drehWunsch - s.drehrate)) / voll, -1, 1);
  s.tempoGrenze = null;
}
