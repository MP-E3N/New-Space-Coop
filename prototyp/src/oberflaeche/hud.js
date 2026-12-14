// ZWECK: Brückenanzeige unten links (Schub, Fahrt, Kurs, Ruder, Route) und Tastenhilfe oben links.
// LIEFERT: erstelleHud({ sende }) → { aktualisiere(schiff), schalteHilfe() }
//          sende({ art, stufe? }) wird beim Klick auf eine Stufe / LÖSCHEN aufgerufen (main.js leitet es als Befehl an die Sim).
// ROUTE (S2): Fährt der Autopilot, ist keine Ruderstufe hervorgehoben; die Ruderlage darunter zeigt das echte Ruder.
// KURVE (S2b): Nimmt der Autopilot vor einer Kurve Fahrt weg, rückt der grüne Soll-Strich am Fahrtbalken auf das Kurventempo
//        und die Routenzeile sagt „drosselt für Kurve“. Die Schubstufe bleibt hervorgehoben (das ist dein Reisetempo).
// WAFFEN (S3): je Waffe Ladebalken + BEREIT / FEUER / LÄDT; ZIEL: Abstand, Peilung und Treffer am Zielschiff.
// REGEL: liest den Sim-Zustand nur. Text wird nur geschrieben, wenn er sich ändert (kein Umbau je Bild).

import { SCHUB_STUFEN, RUDER_STUFEN } from '../sim/konstanten.js';
import { TYP, tempoLaengs } from '../sim/schiff.js';
import { WAFFEN_DATEN } from '../sim/waffen.js';

const RUDER_KURZ = { '-2': 'HART L', '-1': 'LINKS', 0: 'MITTE', 1: 'RECHTS', 2: 'HART R' };

export function erstelleHud({ sende }) {
  const hilfe = document.createElement('div');
  hilfe.id = 'hilfe';
  hilfe.innerHTML = [
    '<b>W</b> / <b>S</b> Schub hoch / runter',
    '<b>A</b> / <b>D</b> Ruder eine Stufe links / rechts',
    '<b>Leertaste</b> Ruder Mitte',
    '<b>Mausrad</b> Zoom · <b>linke Maus ziehen</b> Kamera drehen',
    '<b>Rechtsklick</b> Wegpunkt setzen · <b>Umschalt+Rechtsklick</b> anhängen',
    '<b>Esc</b> / <b>Entf</b> Route löschen · Ruder von Hand beendet die Route',
    '<b>C</b> Kamera: Verfolger / Übersicht / Frei',
    '<b>P</b> Pause · <b>F9</b> Bildrauschen · <b>H</b> Hilfe aus',
  ].join('<br>');

  const el = document.createElement('div');
  el.id = 'bruecke';
  el.innerHTML = `
    <div class="kopf">KREUZER · BRÜCKE</div>
    <div class="reihe"><span class="etikett">SCHUB</span><div class="stufen schub">${
      SCHUB_STUFEN.map((n, i) => `<button type="button" data-art="schub" data-stufe="${i}">${n}</button>`).join('')}</div></div>
    <div class="reihe"><span class="etikett">FAHRT</span><div class="wert"><b class="fahrt">0</b><small>m/s</small>
      <div class="balken"><i class="ist"></i><i class="soll"></i></div></div></div>
    <div class="reihe"><span class="etikett">KURS</span><div class="wert"><b class="kurs">000°</b>
      <small class="drehung"></small></div></div>
    <div class="reihe"><span class="etikett">RUDER</span><div class="stufen ruder">${
      RUDER_STUFEN.map((r) => `<button type="button" data-art="ruder" data-stufe="${r.stufe}">${RUDER_KURZ[r.stufe]}</button>`).join('')}</div></div>
    <div class="reihe"><span class="etikett"></span><div class="ruderlage"><i class="mitte"></i><i class="ist"></i></div></div>
    <div class="reihe"><span class="etikett">ROUTE</span><div class="routetext"></div>
      <button type="button" class="routeweg" data-art="routeLoeschen" title="Route löschen (Esc / Entf)">✕</button></div>
    <div class="reihe"><span class="etikett">WAFFEN</span><div class="waffen"></div></div>
    <div class="reihe"><span class="etikett">ZIEL</span><div class="zieltext"></div></div>`;
  document.body.append(hilfe, el);

  el.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-art]');
    if (!b) return;
    sende(b.dataset.stufe === undefined ? { art: b.dataset.art } : { art: b.dataset.art, stufe: +b.dataset.stufe });
    b.blur(); // sonst löst die Leertaste den Knopf erneut aus
  });

  const q = (s) => el.querySelector(s);
  const teile = {
    fahrt: q('.fahrt'), kurs: q('.kurs'), drehung: q('.drehung'),
    balkenIst: q('.balken .ist'), balkenSoll: q('.balken .soll'), ruderIst: q('.ruderlage .ist'),
    schub: [...el.querySelectorAll('.schub button')], ruder: [...el.querySelectorAll('.ruder button')],
    routeText: q('.routetext'), routeWeg: q('.routeweg'), waffen: q('.waffen'), zielText: q('.zieltext'),
  };
  const alt = {};
  const setze = (schluessel, wert, fn) => { if (alt[schluessel] !== wert) { alt[schluessel] = wert; fn(wert); } };

  function aktualisiere(s, welt) {
    const t = TYP(s), vMax = t.tempo[t.tempo.length - 1], v = tempoLaengs(s);
    setze('fahrt', Math.round(v), (w) => { teile.fahrt.textContent = String(w); });
    setze('balkenIst', Math.round(Math.max(0, v) / vMax * 200) / 2, (w) => { teile.balkenIst.style.width = w + '%'; });
    const soll = s.tempoGrenze === null ? t.tempo[s.schubStufe] : Math.min(t.tempo[s.schubStufe], s.tempoGrenze);
    setze('balkenSoll', Math.round(soll / vMax * 200) / 2, (w) => { teile.balkenSoll.style.left = w + '%'; });
    setze('balkenGrenze', s.tempoGrenze !== null, (w) => { teile.balkenSoll.classList.toggle('kurve', w); });
    const grad = Math.round(s.kurs * 180 / Math.PI) % 360;
    setze('kurs', grad, (w) => { teile.kurs.textContent = String(w).padStart(3, '0') + '°'; });
    const dreh = Math.round(s.drehrate * 180 / Math.PI * 10) / 10;
    setze('drehung', dreh, (w) => {
      teile.drehung.textContent = Math.abs(w) < 0.05 ? 'geradeaus' : 'dreht ' + Math.abs(w).toFixed(1).replace('.', ',') + ' °/s ' + (w > 0 ? 'rechts' : 'links');
    });
    setze('ruderIst', Math.round(s.ruder * 100), (w) => { teile.ruderIst.style.left = (50 + w / 2) + '%'; });
    setze('schub', s.schubStufe, (w) => teile.schub.forEach((b, i) => b.classList.toggle('an', i === w)));
    const auto = s.route.length > 0;
    setze('ruder', auto ? 'auto' : s.ruderStufe, (w) => teile.ruder.forEach((b) => b.classList.toggle('an', +b.dataset.stufe === w)));
    setze('routeText', routeText(s), (w) => { teile.routeText.innerHTML = w; });
    setze('routeWeg', auto, (w) => { teile.routeWeg.style.visibility = w ? 'visible' : 'hidden'; });
    setze('waffen', waffenText(s), (w) => { teile.waffen.innerHTML = w; });
    setze('ziel', welt ? zielText(s, welt) : '', (w) => { teile.zielText.innerHTML = w; });
  }

  return { aktualisiere, schalteHilfe: () => hilfe.classList.toggle('versteckt') };
}

/** Je Waffe: Name, Ladebalken, BEREIT / FEUER / LÄDT n s (ganze Sekunden, damit der Text nicht je Bild wechselt). */
function waffenText(s) {
  return (s.waffen ?? []).map((w) => {
    const D = WAFFEN_DATEN[w.art];
    const feuert = w.salveRest > 0, bereit = !feuert && w.nachladen <= 0;
    const anteil = bereit ? 100 : feuert ? 0 : Math.floor((1 - w.nachladen / D.nachladen) * 20) * 5;
    const zustand = feuert ? '<em class="feuer">FEUER</em>' : bereit ? '<em class="bereit">BEREIT</em>' : 'LÄDT ' + Math.ceil(w.nachladen) + ' s';
    return `<div class="waffe${bereit ? ' an' : ''}"><span>${w.name}</span><i class="lade"><i style="width:${anteil}%"></i></i><small>${zustand}</small></div>`;
  }).join('');
}

/** Nächstes fremdes Schiff: Abstand, Peilung relativ zum Bug, erhaltene Treffer. */
function zielText(s, welt) {
  let best = null, d = Infinity;
  for (const z of welt.schiffe) {
    if (z.seite === s.seite) continue;
    const a = Math.hypot(z.x - s.x, z.y - s.y);
    if (a < d) { d = a; best = z; }
  }
  if (!best) return '<span class="leer">kein Ziel</span>';
  let rel = Math.atan2(best.x - s.x, best.y - s.y) - s.kurs;
  rel = Math.round(((rel * 180 / Math.PI) % 360 + 540) % 360 - 180);
  const seite = Math.abs(rel) < 15 ? 'voraus' : Math.abs(rel) > 165 ? 'achteraus' : rel > 0 ? 'rechts' : 'links';
  return `<b>ZIELSCHIFF</b> · ${km(Math.round(d / 100) * 100)} · ${seite} (${rel > 0 ? '+' : ''}${rel}°) · <b class="treffer">${best.treffer ?? 0} Treffer</b>`;
}

const km = (m) => (m / 1000).toFixed(1).replace('.', ',') + ' km';

/** „AUTOPILOT · 3 Punkte · nächster 2,4 km · gesamt 9,1 km“ (auf 100 m gerundet, damit der Text nicht je Bild wechselt) */
function routeText(s) {
  const n = s.route.length;
  if (!n) return '<span class="leer">keine · Rechtsklick auf die Karte</span>';
  let weg = Math.hypot(s.route[0].x - s.x, s.route[0].y - s.y);
  const naechster = weg;
  for (let i = 1; i < n; i++) weg += Math.hypot(s.route[i].x - s.route[i - 1].x, s.route[i].y - s.route[i - 1].y);
  const r = (m) => Math.round(m / 100) * 100;
  const kurve = s.tempoGrenze === null ? ''
    : '<br><i class="kurve">drosselt für Kurve · Soll ' + Math.round(Math.min(s.tempoGrenze, TYP(s).tempo[s.schubStufe])) + ' m/s</i>';
  return '<b>AUTOPILOT</b> · ' + n + (n === 1 ? ' Punkt' : ' Punkte') + ' · nächster ' + km(r(naechster))
    + (n > 1 ? ' · gesamt ' + km(r(weg)) : '') + kurve;
}
