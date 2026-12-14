// ZWECK: Knopfleiste unten rechts (Pause, Bildrauschen, Regler) und kurze Meldungen in der Bildmitte.
// LIEFERT: erstelleKnoepfe({ rauschen }) → { meldung(text), schaltePause(), schalteRauschen(), get pausiert }
// HERKUNFT: Rauschen-Knopf und Stärke-Regler nach Schwarmfront src/gefecht/gefecht.js (R33b/R33c) nachgebaut:
//           gleiche Beschriftung, Taste F9, Stärke 0–200 % in 5er-Schritten, beides im Browser gemerkt.
// REGEL: reine Bedienung — ändert die Sim nicht (Pause hält nur die Hauptschleife an, siehe main.js).

const SCHLUESSEL = { rauschen: 'flottenbund.rauschen', staerke: 'flottenbund.rauschenStaerke' };
const merke = (k, v) => { try { localStorage.setItem(k, String(v)); } catch { /* ohne Speicher */ } };
const lies = (k, std) => { try { return localStorage.getItem(k) ?? std; } catch { return std; } };

export function erstelleKnoepfe({ rauschen }) {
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
  const reglerKnopf = knopf('regler-knopf', 'Stärke des Bildrauschens einstellen');
  const rauschenKnopf = knopf('rauschen-knopf', 'Retro-Bildrauschen an/aus (Taste F9)');
  const pauseKnopf = knopf('pause-knopf', 'Simulation anhalten (Taste P)');
  reglerKnopf.textContent = '⚙ REGLER';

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
  };
}
