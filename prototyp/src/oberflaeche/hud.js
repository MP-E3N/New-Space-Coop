// ZWECK: Brückenanzeige unten links (Schub, Fahrt, Kurs, Ruder, Route) und Tastenhilfe oben links.
// LIEFERT: erstelleHud({ sende, neustart, waehleZiel }) → { aktualisiere(schiff, welt), schalteHilfe() }
// S6: GEGNER-Einträge sind anklickbar (waehleZiel(id), erneuter Klick wählt ab), das gewählte Ziel ist bernsteinfarben markiert.
//     Zeile WAFFEN fasst die Türme zu einem Eintrag TÜRME zusammen (ABWEHR, wenn sie gerade auf eine Rakete schießen).
//     Zeile RAKETEN: Vorrat, Zustand (BEREIT · F / kein Ziel / lädt / leer) und Warnung bei anfliegenden Raketen.
//          neustart(schwierigkeit) wird von den Knöpfen der Gefechtsende-Tafel aufgerufen (main.js)
// S4: Zeile RUMPF (Schild blau, Hülle bernstein → rot), Zeile ZIEL mit Schild/Hülle des Gegners und was die KI gerade tut,
//     Tafel SIEG / NIEDERLAGE mit Gefechtsdauer und Neustart je Schwierigkeit.
//          sende({ art, stufe? }) wird beim Klick auf eine Stufe / LÖSCHEN aufgerufen (main.js leitet es als Befehl an die Sim).
// ROUTE (S2): Fährt der Autopilot, ist keine Ruderstufe hervorgehoben; die Ruderlage darunter zeigt das echte Ruder.
// KURVE (S2b): Nimmt der Autopilot vor einer Kurve Fahrt weg, rückt der grüne Soll-Strich am Fahrtbalken auf das Kurventempo
//        und die Routenzeile sagt „drosselt für Kurve“. Die Schubstufe bleibt hervorgehoben (das ist dein Reisetempo).
// WAFFEN (S3): je Waffe Ladebalken + BEREIT / FEUER / LÄDT; ZIEL: Abstand, Peilung und Treffer am Zielschiff.
// S5: Zeile GEGNER listet alle fremden Schiffe (nächstes zuerst, Wracks am Ende); die Ende-Tafel zählt die zerstörten Gegner.
// REGEL: liest den Sim-Zustand nur. Text wird nur geschrieben, wenn er sich ändert (kein Umbau je Bild).

import { SCHUB_STUFEN, RUDER_STUFEN } from '../sim/konstanten.js';
import { TYP, tempoLaengs } from '../sim/schiff.js';
import { WAFFEN_DATEN } from '../sim/waffen.js';
import { SCHWIERIGKEIT } from '../sim/ki.js';

const RUDER_KURZ = { '-2': 'HART L', '-1': 'LINKS', 0: 'MITTE', 1: 'RECHTS', 2: 'HART R' };

export function erstelleHud({ sende, neustart = () => {}, waehleZiel = () => {} }) {
  const hilfe = document.createElement('div');
  hilfe.id = 'hilfe';
  hilfe.innerHTML = [
    '<b>W</b> / <b>S</b> Schub hoch / runter',
    '<b>A</b> / <b>D</b> Ruder eine Stufe links / rechts',
    '<b>Leertaste</b> Ruder Mitte',
    '<b>Mausrad</b> Zoom · <b>linke Maus ziehen</b> Kamera drehen',
    '<b>Rechtsklick</b> Wegpunkt setzen · <b>Umschalt+Rechtsklick</b> anhängen',
    '<b>Esc</b> / <b>Entf</b> Route löschen · Ruder von Hand beendet die Route',
    '<b>Linksklick</b> auf Gegner / <b>Tab</b> Ziel wählen · <b>X</b> abwählen · <b>F</b> Rakete',
    '<b>C</b> Kamera: Verfolger / Übersicht / Frei',
    '<b>R</b> Neustart · Gegner: Knopf <b>LAGE</b>, Schwierigkeit: Knopf <b>KI</b> unten rechts',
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
    <div class="reihe"><span class="etikett">RUMPF</span><div class="rumpf"></div></div>
    <div class="reihe"><span class="etikett">WAFFEN</span><div class="waffen"></div></div>
    <div class="reihe"><span class="etikett">RAKETEN</span><div class="raketentext"></div></div>
    <div class="reihe"><span class="etikett">GEGNER</span><div class="zieltext"></div></div>`;
  // S4: Gefechtsende
  const ende = document.createElement('div');
  ende.id = 'gefechtsende';
  ende.innerHTML = '<div class="titel"></div><div class="unter"></div><div class="knoepfe">'
    + Object.entries(SCHWIERIGKEIT).map(([k, w]) => '<button type="button" data-schw="' + k + '">NEUSTART ' + w.name + '</button>').join('')
    + '</div><div class="tipp">oder Taste R (gleiche Lage und Schwierigkeit)</div>';
  ende.addEventListener('click', (e) => { const b = e.target.closest('button[data-schw]'); if (b) { b.blur(); neustart(b.dataset.schw); } });
  document.body.append(hilfe, el, ende);

  el.addEventListener('click', (e) => {
    const f = e.target.closest('.feind[data-id]'); // S6: Eintrag in GEGNER anklicken = Ziel wählen / abwählen
    if (f) { waehleZiel(f.classList.contains('gewaehlt') ? null : +f.dataset.id); return; }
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
    rumpf: q('.rumpf'), routeText: q('.routetext'), routeWeg: q('.routeweg'), waffen: q('.waffen'), zielText: q('.zieltext'), raketen: q('.raketentext'),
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
    setze('rumpf', rumpfText(s), (w) => { teile.rumpf.innerHTML = w; });
    setze('ziel', welt ? zielText(s, welt) : '', (w) => { teile.zielText.innerHTML = w; });
    setze('raketen', welt ? raketenText(s, welt) : '', (w) => { teile.raketen.innerHTML = w; });
    const e = welt?.ende;
    setze('ende', e ? e.sieger + '|' + welt.schwierigkeit + '|' + welt.runde : '', () => {
      ende.classList.toggle('an', !!e);
      if (!e) return;
      ende.classList.toggle('sieg', e.sieger === 'spieler');
      ende.querySelector('.titel').textContent = e.sieger === 'spieler' ? 'SIEG' : 'NIEDERLAGE';
      const m = Math.floor(e.zeit / 60), sek = String(Math.floor(e.zeit % 60)).padStart(2, '0');
      const feinde = welt.schiffe.filter((x) => x.seite === 'gegner');
      const versenkt = feinde.filter((x) => x.zerstoert).length;
      ende.querySelector('.unter').textContent = (e.sieger === 'spieler'
        ? (feinde.length > 1 ? 'Alle ' + feinde.length + ' Gegner zerstört' : 'Gegnerschiff zerstört')
        : 'Dein Kreuzer ist verloren' + (feinde.length > 1 ? ' · ' + versenkt + ' von ' + feinde.length + ' Gegnern zerstört' : ''))
        + ' · Gefecht ' + m + ':' + sek + ' · KI ' + (SCHWIERIGKEIT[welt.schwierigkeit]?.name ?? '');
      ende.querySelectorAll('button').forEach((b) => b.classList.toggle('an', b.dataset.schw === welt.schwierigkeit));
    });
  }

  return { aktualisiere, schalteHilfe: () => hilfe.classList.toggle('versteckt') };
}

/** Je Waffe: Name, Ladebalken, BEREIT / FEUER / LÄDT n s (ganze Sekunden, damit der Text nicht je Bild wechselt). */
function waffenText(s) {
  const tuerme = (s.waffen ?? []).filter((w) => WAFFEN_DATEN[w.art].turm);
  return (s.waffen ?? []).filter((w) => !WAFFEN_DATEN[w.art].turm).map((w) => {
    const D = WAFFEN_DATEN[w.art];
    const feuert = w.salveRest > 0, bereit = !feuert && w.nachladen <= 0;
    const anteil = bereit ? 100 : feuert ? 0 : Math.floor((1 - w.nachladen / D.nachladen) * 20) * 5;
    const zustand = feuert ? '<em class="feuer">FEUER</em>' : bereit ? '<em class="bereit">BEREIT</em>' : 'LÄDT ' + Math.ceil(w.nachladen) + ' s';
    return `<div class="waffe${bereit ? ' an' : ''}"><span>${w.name}</span><i class="lade"><i style="width:${anteil}%"></i></i><small>${zustand}</small></div>`;
  }).join('') + (tuerme.length ? turmText(tuerme) : '');
}

/** S6: alle Türme als ein Eintrag — Anzahl, Ladebalken des am weitesten geladenen, ABWEHR bei Feuer auf eine Rakete. */
function turmText(tuerme) {
  const feuert = tuerme.some((w) => w.salveRest > 0), abwehr = tuerme.some((w) => w.salveRest > 0 && w.zielRakete);
  const rest = Math.min(...tuerme.map((w) => w.nachladen)), D = WAFFEN_DATEN[tuerme[0].art];
  const bereit = !feuert && rest <= 0;
  const anteil = bereit ? 100 : feuert ? 0 : Math.floor((1 - rest / D.nachladen) * 20) * 5;
  const zustand = abwehr ? '<em class="feuer">ABWEHR</em>' : feuert ? '<em class="feuer">FEUER</em>' : bereit ? '<em class="bereit">BEREIT</em>' : 'LÄDT ' + Math.ceil(rest) + ' s';
  return `<div class="waffe${bereit ? ' an' : ''}"><span>TÜRME ×${tuerme.length}</span><i class="lade"><i style="width:${anteil}%"></i></i><small>${zustand}</small></div>`;
}

/** S6: Vorrat als Kästchen, Zustand, Warnung bei anfliegenden feindlichen Raketen (ganze Sekunden, kein Text-Flackern). */
function raketenText(s, welt) {
  const r = s.raketen;
  const anflug = (welt.raketen ?? []).filter((x) => x.seite !== s.seite && x.ziel === s.id).length;
  const warnung = anflug ? ' <em class="warnung">⚠ ' + anflug + (anflug === 1 ? ' RAKETE' : ' RAKETEN') + ' IM ANFLUG</em>' : '';
  if (!r) return '<span class="leer">keine an Bord</span>' + warnung;
  const kaestchen = '<span class="vorrat">' + Array.from({ length: 8 }, (_, i) => '<i class="' + (i < r.vorrat ? 'voll' : '') + '"></i>').join('') + '</span>';
  const zustand = s.zerstoert ? '' : r.vorrat <= 0 ? 'leer' : r.pause > 0 ? 'lädt ' + Math.ceil(r.pause) + ' s'
    : s.zielId == null ? 'kein Ziel · <b>Tab</b> / Klick' : '<em class="bereit">BEREIT · F</em>';
  return kaestchen + ' <small>' + r.vorrat + ' · ' + zustand + '</small>' + warnung;
}

/** Zwei Balken: Schild (blau) und Hülle. Auf 5 % gerundet, damit der Text nicht je Bild wechselt. */
function balken(s, kurz = false) {
  const sp = Math.round((s.schild / (s.schildMax || 1)) * 20) * 5, hp = Math.max(0, Math.round((s.huelle / (s.huelleMax || 1)) * 20) * 5);
  const kritisch = hp <= 30 ? ' kritisch' : '';
  const k = kurz ? ' kurz' : '';
  return '<span class="sb' + k + '"><i class="schild" style="width:' + sp + '%"></i></span>'
    + (kurz ? '' : '<small>SCHILD ' + sp + ' %</small>')
    + '<span class="sb' + k + '"><i class="huelle' + kritisch + '" style="width:' + hp + '%"></i></span>'
    + (kurz ? '' : '<small class="' + kritisch + '">HÜLLE ' + hp + ' %</small>');
}

function rumpfText(s) {
  return s.zerstoert ? '<em class="verloren">ZERSTÖRT</em>' : balken(s);
}

const KI_LAGE = { anflug: 'hält auf dich zu', breitseite: 'zeigt die Breitseite', abdrehen: 'dreht ab', ruhe: 'ohne Ziel',
  lauern: 'lauert achtern' };

/** S5: alle fremden Schiffe, das nächste zuerst (heller), Wracks als eine Zeile am Ende. Je Schiff: Klasse, Abstand, Peilung
 *  relativ zum Bug, was die KI gerade tut, darunter Schild/Hülle und Treffer. */
function zielText(s, welt) {
  const fremde = welt.schiffe.filter((z) => z.seite !== s.seite)
    .map((z) => ({ z, d: Math.hypot(z.x - s.x, z.y - s.y) }))
    .sort((a, b) => (a.z.zerstoert - b.z.zerstoert) || (a.d - b.d));
  if (!fremde.length) return '<span class="leer">kein Ziel</span>';
  return fremde.map(({ z, d }, i) => {
    const name = z.seite === 'ziel' ? 'ZIELSCHIFF' : TYP(z).name.toUpperCase();
    if (z.zerstoert) return `<div class="feind wrack"><b>${name}</b> · zerstört</div>`;
    const lage = z.ki ? ' · <i class="kilage">' + (KI_LAGE[z.ki.lage] ?? '') + '</i>' : '';
    let rel = Math.atan2(z.x - s.x, z.y - s.y) - s.kurs;
    rel = Math.round(((rel * 180 / Math.PI) % 360 + 540) % 360 - 180);
    const seite = Math.abs(rel) < 15 ? 'voraus' : Math.abs(rel) > 165 ? 'achteraus' : rel > 0 ? 'rechts' : 'links';
    const gew = z.id === s.zielId, hell = gew || (s.zielId == null && i === 0);
    return `<div class="feind${hell ? ' naechster' : ''}${gew ? ' gewaehlt' : ''}" data-id="${z.id}" title="${gew ? 'Klick: Ziel abwählen' : 'Klick: als Ziel wählen'}">${gew ? '<b class="zielzeichen">◆ ZIEL</b> ' : ''}<b>${name}</b> · ${km(Math.round(d / 100) * 100)} · ${seite} (${rel > 0 ? '+' : ''}${rel}°)${lage}`
      + `<br>${balken(z, true)} <b class="treffer">${z.treffer ?? 0} Treffer</b></div>`;
  }).join('');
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
  const kurve = s.routeDrehen ? '<br><i class="kurve">hält an und dreht auf der Stelle</i>' : s.tempoGrenze === null ? ''
    : '<br><i class="kurve">drosselt für Kurve · Soll ' + Math.round(Math.min(s.tempoGrenze, TYP(s).tempo[s.schubStufe])) + ' m/s</i>';
  return '<b>AUTOPILOT</b> · ' + n + (n === 1 ? ' Punkt' : ' Punkte') + ' · nächster ' + km(r(naechster))
    + (n > 1 ? ' · gesamt ' + km(r(weg)) : '') + kurve;
}
