// ZWECK: Startet den Prototyp und verbindet Sim, Grafik und Bedienung in der Hauptschleife.
// TAKT: Die Sim läuft in festen Schritten (30 pro Sekunde, sim/konstanten.js). Die Grafik zeichnet so oft der Bildschirm
//       kann und blendet zwischen zwei Sim-Schritten über (alpha). WARUM: Gleichlauf für späteren Koop, weich auf dem Schirm.
// KOOP-VORBEREITUNG: Alles, was die Welt ändert, läuft als Befehl über befehl(welt, …). Später schickt ein Mitspieler genau
//       diese Befehle an den Gastgeber, und der Gastgeber schickt den Weltzustand zurück.

import './oberflaeche/stil.css';
import './grafik/rauschen.css';
import { erstelleWelt, befehl, schritt, schiffMitId, neustart, LAGEN } from './sim/welt.js';
import { SCHWIERIGKEIT } from './sim/ki.js';
import { DT } from './sim/konstanten.js';
import { TYP } from './sim/schiff.js';
import { erstelleGrafik } from './grafik/grafik.js';
import { erstelleRauschen } from './grafik/rauschen.js';
import { erstelleHud } from './oberflaeche/hud.js';
import { erstelleKnoepfe } from './oberflaeche/knoepfe.js';
import { erstelleEingabe } from './oberflaeche/eingabe.js';

const SPIELER = 1; // id des eigenen Schiffs

// S4: Gefecht gegen KI-Gegner. Schwierigkeit kommt vom KI-Knopf, die Lage (S5: welche Gegner) vom LAGE-Knopf (beides gemerkt).
let welt = null;
const sende = (b) => befehl(welt, { schiff: SPIELER, ...b });

const grafik = erstelleGrafik(document.getElementById('leinwand'), { folgeId: SPIELER });
const rauschen = erstelleRauschen();
const hud = erstelleHud({ sende, neustart: (k) => starteNeu(k), waehleZiel: (id) => waehleZiel(id) });
const knoepfe = erstelleKnoepfe({ rauschen, neustart: () => starteNeu() });
welt = erstelleWelt({ seed: 1, gegner: 'ki', schwierigkeit: knoepfe.schwierigkeit, lage: knoepfe.lage });
/** Neues Gefecht in DERSELBEN Welt (Eingabe und Grafik halten sie fest). Anderer Seed je Runde → andere Streuung. */
function starteNeu(schwierigkeit = knoepfe.schwierigkeit) {
  knoepfe.setzeSchwierigkeit(schwierigkeit);
  neustart(welt, { seed: welt.runde + 1, gegner: 'ki', schwierigkeit, lage: knoepfe.lage });
  knoepfe.meldung('NEUES GEFECHT · ' + LAGEN[knoepfe.lage].name + ' · KI ' + SCHWIERIGKEIT[schwierigkeit].name);
}
// S6: Zielsystem — Klick auf einen Gegner wählt ihn, Klick ins Leere wählt ab; Tab blättert (nach Abstand), X wählt ab, F Rakete
const ich = () => schiffMitId(welt, SPIELER);
function waehleZiel(id) {
  sende({ art: 'ziel', ziel: id });
  const z = id == null ? null : schiffMitId(welt, id);
  knoepfe.meldung(z ? 'ZIEL: ' + TYP(z).name.toUpperCase() : 'ZIEL ABGEWÄHLT');
}
function naechstesZiel() {
  const s = ich();
  const feinde = welt.schiffe.filter((z) => z.seite !== s.seite && !z.zerstoert)
    .sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y));
  if (!feinde.length) return;
  const i = feinde.findIndex((z) => z.id === s.zielId);
  waehleZiel(feinde[(i + 1) % feinde.length].id);
}
function rakete() {
  const s = ich(), r = s.raketen;
  if (s.zerstoert || !r) return;
  if (s.zielId == null) knoepfe.meldung('KEIN ZIEL — Tab oder Klick auf einen Gegner');
  else if (r.vorrat <= 0) knoepfe.meldung('KEINE RAKETEN MEHR');
  else if (r.pause > 0) knoepfe.meldung('RAKETE LÄDT — ' + Math.ceil(r.pause) + ' s');
  else sende({ art: 'rakete' });
}

erstelleEingabe({
  welt, schiffId: SPIELER, sende,
  leinwand: document.getElementById('leinwand'), kartenPunkt: grafik.kartenPunkt, klickPuls: grafik.klickPuls,
  tasten: {
    pause: knoepfe.schaltePause,
    rauschen: knoepfe.schalteRauschen,
    hilfe: hud.schalteHilfe,
    neustart: () => starteNeu(),
    klick: (x, y) => waehleZiel(grafik.schiffAmPunkt(x, y, welt)),
    naechstesZiel, zielAb: () => waehleZiel(null), rakete,
    kamera: () => knoepfe.meldung('KAMERA: ' + ({ verfolger: 'VERFOLGER', weit: 'ÜBERSICHT', frei: 'FREI — ZIEHEN DREHT, RAD ZOOMT' })[grafik.kamera.umschalten()] + ' (C)'),
  },
});

// Zum Nachsehen in der Browser-Konsole (nur lesen): __flottenbund.welt, __flottenbund.grafik.waffen.zaehler
window.__flottenbund = { welt, grafik };

let akku = 0, zuletzt = performance.now();
function bild(jetzt) {
  const dt = Math.min(0.25, (jetzt - zuletzt) / 1000); // nach Tab-Wechsel nicht minutenlang nachrechnen
  zuletzt = jetzt;
  if (!knoepfe.pausiert) {
    akku += dt;
    while (akku >= DT) { schritt(welt); grafik.nachSchritt(welt); akku -= DT; } // Ereignisse gelten nur einen Schritt
  }
  const alpha = knoepfe.pausiert ? 1 : akku / DT;
  grafik.zeichne(welt, alpha, dt);
  hud.aktualisiere(schiffMitId(welt, SPIELER), welt);
  rauschen.aktualisiere(dt);
  requestAnimationFrame(bild);
}
requestAnimationFrame(bild);
