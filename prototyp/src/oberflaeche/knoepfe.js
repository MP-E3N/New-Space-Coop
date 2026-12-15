// ZWECK: Knopfleiste unten rechts (Pause, Bildrauschen, Regler) und kurze Meldungen in der Bildmitte.
// LIEFERT: erstelleKnoepfe({ rauschen, neustart }) → { meldung(text), schaltePause(), schalteRauschen(), get pausiert,
//          get schwierigkeit }
// S4: Knopf ↻ NEUSTART (Taste R) und Knopf KI: LEICHT / NORMAL / SCHWER (reihum, im Browser gemerkt; gilt ab dem nächsten
//     Neustart — WARUM nicht sofort: ein Klick soll kein laufendes Gefecht abbrechen).
// S5: Knopf LAGE: DUELL / 2 FREGATTEN / KREUZER + 2 FREGATTEN (genauso: reihum, gemerkt, ab Neustart) → get lage.
// HERKUNFT: Rauschen-Knopf und Stärke-Regler nach Schwarmfront src/gefecht/gefecht.js (R33b/R33c) nachgebaut:
//           gleiche Beschriftung, Taste F9, Stärke 0–200 % in 5er-Schritten, beides im Browser gemerkt.
// REGEL: reine Bedienung — ändert die Sim nicht (Pause hält nur die Hauptschleife an, siehe main.js).

import { SCHWIERIGKEIT } from '../sim/ki.js';
import { LAGEN } from '../sim/welt.js';

const SCHLUESSEL = { rauschen: 'flottenbund.rauschen', staerke: 'flottenbund.rauschenStaerke', ki: 'flottenbund.ki', lage: 'flottenbund.lage' };
const merke = (k, v) => { try { localStorage.setItem(k, String(v)); } catch { /* ohne Speicher */ } };
const lies = (k, std) => { try { return localStorage.getItem(k) ?? std; } catch { return std; } };

export function erstelleKnoepfe({ rauschen, neustart = () => {} }) {
  const meldungEl = document.createElement('div');
  meldungEl.id = 'meldung';
  let meldungUhr = 0;
  function meldung(text) {
    meldungEl.textContent = text;
    meldungEl.classList.add('sichtbar');
    clearTimeout(meldungUhr);
    meldungUhr = setTimeout(() => meldungEl.classList.remove('sichtbar'), 1600);
  }

  const leiste = document.createElement('div');
  leiste.id = 'knopfleiste';
  const knopf = (id, titel) => {
    const b = document.createElement('button');
    b.id = id; b.type = 'button'; b.title = titel;
    leiste.append(b);
    return b;
  };
  const neuKnopf = knopf('neustart-knopf', 'Gefecht neu beginnen (Taste R)');
  const lageKnopf = knopf('lage-knopf', 'Welche Gegner kommen (gilt ab dem nächsten Neustart)');
  const kiKnopf = knopf('ki-knopf', 'Schwierigkeit des KI-Gegners (gilt ab dem nächsten Neustart)');
  const reglerKnopf = knopf('regler-knopf', 'Stärke des Bildrauschens einstellen');
  const rauschenKnopf = knopf('rauschen-knopf', 'Retro-Bildrauschen an/aus (Taste F9)');
  const pauseKnopf = knopf('pause-knopf', 'Simulation anhalten (Taste P)');
  reglerKnopf.textContent = '⚙ REGLER';

  // S4: Neustart und Schwierigkeit
  neuKnopf.textContent = '↻ NEUSTART (R)';
  neuKnopf.addEventListener('click', () => neustart());
  const stufen = Object.keys(SCHWIERIGKEIT);
  let schwierigkeit = stufen.includes(lies(SCHLUESSEL.ki, 'normal')) ? lies(SCHLUESSEL.ki, 'normal') : 'normal';
  const zeigeKi = () => { kiKnopf.textContent = 'KI: ' + SCHWIERIGKEIT[schwierigkeit].name; };
  function setzeSchwierigkeit(k, melden = true) {
    schwierigkeit = k; merke(SCHLUESSEL.ki, k); zeigeKi();
    if (melden) meldung('KI ' + SCHWIERIGKEIT[k].name + ' — gilt ab Neustart (R)');
  }
  kiKnopf.addEventListener('click', () => setzeSchwierigkeit(stufen[(stufen.indexOf(schwierigkeit) + 1) % stufen.length]));
  zeigeKi();

  // S5: Gefechtslage (Duell / 2 Fregatten / Verband) — wie die Schwierigkeit: reihum, gemerkt, gilt ab Neustart
  const lagen = Object.keys(LAGEN);
  let lage = lagen.includes(lies(SCHLUESSEL.lage, 'duell')) ? lies(SCHLUESSEL.lage, 'duell') : 'duell';
  const zeigeLage = () => { lageKnopf.textContent = 'LAGE: ' + LAGEN[lage].name; };
  lageKnopf.addEventListener('click', () => {
    lage = lagen[(lagen.indexOf(lage) + 1) % lagen.length]; merke(SCHLUESSEL.lage, lage); zeigeLage();
    meldung('LAGE ' + LAGEN[lage].name + ' — gilt ab Neustart (R)');
  });
  zeigeLage();

  // Pause
  let pausiert = false;
  function setzePause(an, melden = true) {
    pausiert = an;
    pauseKnopf.textContent = an ? '▶ WEITER (P)' : '⏸ PAUSE (P)';
    pauseKnopf.classList.toggle('an', an);
    if (melden) meldung(an ? 'PAUSE' : 'WEITER');
  }
  pauseKnopf.addEventListener('click', () => setzePause(!pausiert));
  setzePause(false, false);

  // Bildrauschen an/aus (Standard: an, wie in Schwarmfront)
  function setzeRauschen(an, melden = true) {
    rauschen.setze(an);
    rauschenKnopf.textContent = an ? '▦ RAUSCHEN AN (F9)' : '▦ RAUSCHEN AUS (F9)';
    rauschenKnopf.classList.toggle('an', an);
    merke(SCHLUESSEL.rauschen, an ? '1' : '0');
    if (melden) meldung('Bildrauschen ' + (an ? 'AN' : 'AUS') + ' (F9)');
  }
  rauschenKnopf.addEventListener('click', () => setzeRauschen(!rauschen.an));
  setzeRauschen(lies(SCHLUESSEL.rauschen, '1') === '1', false);

  // Regler-Feld mit Stärke (0–200 %)
  const feld = document.createElement('div');
  feld.id = 'regler-feld';
  feld.innerHTML = '<label>BILDRAUSCHEN <b class="w-r"></b></label><input type="range" class="r-r" min="0" max="200" step="5">';
  const rR = feld.querySelector('.r-r'), wR = feld.querySelector('.w-r');
  function setzeStaerke(p) {
    rauschen.setzeStaerke(p / 100);
    rR.value = String(p);
    wR.textContent = p + ' %';
    merke(SCHLUESSEL.staerke, p);
  }
  rR.addEventListener('input', () => setzeStaerke(+rR.value));
  setzeStaerke(+lies(SCHLUESSEL.staerke, '100'));
  reglerKnopf.addEventListener('click', () => {
    const an = !feld.classList.contains('an');
    feld.classList.toggle('an', an);
    reglerKnopf.classList.toggle('an', an);
  });

  // WARUM blur nach Klick: sonst löst die Leertaste (Ruder Mitte) den zuletzt geklickten Knopf noch einmal aus
  leiste.addEventListener('click', (e) => e.target.blur?.());

  document.body.append(meldungEl, leiste, feld);
  return {
    meldung,
    schaltePause: () => setzePause(!pausiert),
    schalteRauschen: () => setzeRauschen(!rauschen.an),
    get pausiert() { return pausiert; },
    get schwierigkeit() { return schwierigkeit; },
    get lage() { return lage; },
    setzeSchwierigkeit: (k) => setzeSchwierigkeit(k, false),
  };
}
