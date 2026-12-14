// ZWECK: Schaden (S4): Schild, Hülle, Zerstörung und das Ende eines Gefechts.
// LIEFERT: nimmSchaden(welt, schiff, menge, x, y) → { schild, huelle } (wie viel jeweils abging)
//          schrittSchilde(welt) (einmal je Sim-Schritt) · pruefeEnde(welt) (setzt welt.ende einmal)
//          erstelleSchaden(typ, faktor) → Startwerte für ein Schiff
// MODELL (Nutzer-Entscheidung S4): EIN Schild ums ganze Schiff. Er fängt Schaden zuerst ab. Nach einer Pause ohne Treffer
//        (schildPause) lädt er wieder (schildLaden je s). Erst wenn er leer ist, trifft es die Hülle. Hülle 0 = zerstört.
//        WARUM Pause vor dem Laden: Sonst würde der Schild zwischen zwei Breitseiten (12 s) fast eine ganze Salve zurückholen.
// ZERSTÖRT: Das Wrack treibt antriebslos aus (Schub STOPP, Ruder Mitte), feuert nicht mehr und wird nicht mehr getroffen.
//        Ereignis welt.ereignisse.zerstoert (nur dieser Schritt) → die Grafik zeigt die große Explosion.
// ENDE: welt.ende = { sieger: 'spieler' | 'gegner', zeit } — sobald eine Seite kein heiles Schiff mehr hat.
// REGEL: kein Three.js, kein DOM, kein Math.random.

import { DT } from './konstanten.js';
import { SCHIFFSTYPEN } from './schiffstypen.js';

/** Startwerte. faktor = Hüllen-Faktor der Schwierigkeit (nur KI-Schiffe, siehe ki.js). */
export function erstelleSchaden(typ, faktor = 1) {
  const t = SCHIFFSTYPEN[typ];
  const huelle = Math.round(t.huelle * faktor);
  return { huelle, huelleMax: huelle, schild: t.schild, schildMax: t.schild, schildUhr: 0, zerstoert: false };
}

export function nimmSchaden(welt, z, menge, x, y) {
  const t = SCHIFFSTYPEN[z.typ];
  z.schildUhr = t.schildPause;
  const schild = Math.min(z.schild, menge);
  z.schild -= schild;
  const huelle = Math.min(z.huelle, menge - schild);
  z.huelle -= huelle;
  if (z.huelle <= 0 && !z.zerstoert) {
    z.zerstoert = true;
    z.schubStufe = 0; z.ruderSoll = 0; z.ruderStufe = 0;
    z.route = []; z.tempoGrenze = null; z.kursSoll = null;
    welt.ereignisse.zerstoert.push({ id: z.id, x: z.x, y: z.y, kurs: z.kurs, seite: z.seite, trefferX: x, trefferY: y });
  }
  return { schild, huelle };
}

export function schrittSchilde(welt) {
  for (const s of welt.schiffe) {
    if (s.zerstoert || s.schildMax === undefined) continue;
    if (s.schildUhr > 0) { s.schildUhr = Math.max(0, s.schildUhr - DT); continue; }
    if (s.schild < s.schildMax) s.schild = Math.min(s.schildMax, s.schild + SCHIFFSTYPEN[s.typ].schildLaden * DT);
  }
}

/** WARUM nur Spieler gegen 'gegner': das stehende Zielschiff aus S3 (seite 'ziel') beendet kein Gefecht. */
export function pruefeEnde(welt) {
  if (welt.ende) return;
  const heil = (seite) => welt.schiffe.some((s) => s.seite === seite && !s.zerstoert);
  const gibt = (seite) => welt.schiffe.some((s) => s.seite === seite);
  if (gibt('spieler') && !heil('spieler')) welt.ende = { sieger: 'gegner', zeit: welt.zeit };
  else if (gibt('gegner') && !heil('gegner')) welt.ende = { sieger: 'spieler', zeit: welt.zeit };
}
