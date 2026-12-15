// ZWECK: Tastatur und Maus → Befehle an die Sim, dazu die Seiten-Tasten (Pause, Rauschen, Kamera, Hilfe).
// LIEFERT: erstelleEingabe({ welt, schiffId, sende, leinwand, kartenPunkt, klickPuls, tasten })
//          tasten = { pause, rauschen, kamera, hilfe, neustart } (Funktionen) · kartenPunkt/klickPuls kommen aus der Grafik
// MAUS (S2): Rechtsklick auf die Karte = neue Route mit einem Wegpunkt, Umschalt+Rechtsklick = Wegpunkt anhängen.
// S6: Linksklick OHNE Ziehen (< 6 px, < 0,4 s) → tasten.klick(clientX, clientY) (main.js wählt dort das Ziel oder wählt ab).
//     WARUM die Grenze: Linke Maus ziehen dreht die Kamera — das soll kein Ziel abwählen.
//     Tasten: Tab nächstes Ziel, X Ziel abwählen, F Rakete.
// WARUM „befohlene“ Stufe statt Ist-Stufe: Drückt man W zweimal schneller als ein Sim-Schritt (33 ms), soll trotzdem
//        zweimal hochgeschaltet werden. Darum zählt der zuletzt gesendete, noch nicht angewendete Befehl.
// REGEL: sendet nur Befehle; die Sim prüft sie noch einmal. Ruder von Hand (A/D/Leertaste) beendet eine Route (Sim-Regel).

import { SCHUB_STUFEN } from '../sim/konstanten.js';
import { schiffMitId } from '../sim/welt.js';

function befohlen(welt, id, art) {
  for (let i = welt.eingang.length - 1; i >= 0; i--) {
    const b = welt.eingang[i];
    if (b.schiff === id && b.art === art) return b.stufe;
  }
  const s = schiffMitId(welt, id);
  return art === 'schub' ? s.schubStufe : s.ruderStufe;
}

export function erstelleEingabe({ welt, schiffId, sende, leinwand, kartenPunkt, klickPuls, tasten }) {
  const klemme = (v, a, b) => Math.max(a, Math.min(b, v));
  const schub = (d) => sende({ art: 'schub', stufe: klemme(befohlen(welt, schiffId, 'schub') + d, 0, SCHUB_STUFEN.length - 1) });
  const ruder = (d) => sende({ art: 'ruder', stufe: klemme(befohlen(welt, schiffId, 'ruder') + d, -2, 2) });
  const routeLoeschen = () => sende({ art: 'routeLoeschen' });

  const belegung = {
    KeyW: () => schub(+1), ArrowUp: () => schub(+1),
    KeyS: () => schub(-1), ArrowDown: () => schub(-1),
    KeyA: () => ruder(-1), ArrowLeft: () => ruder(-1),
    KeyD: () => ruder(+1), ArrowRight: () => ruder(+1),
    Space: () => sende({ art: 'ruder', stufe: 0 }),
    Escape: routeLoeschen, Delete: routeLoeschen, Backspace: routeLoeschen,
    KeyP: tasten.pause, F9: tasten.rauschen, KeyC: tasten.kamera, KeyH: tasten.hilfe,
    KeyR: tasten.neustart ?? (() => {}),
    Tab: tasten.naechstesZiel ?? (() => {}), KeyX: tasten.zielAb ?? (() => {}), KeyF: tasten.rakete ?? (() => {}), // S6
  };

  addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const fn = belegung[e.code];
    if (!fn) return;
    e.preventDefault();
    if (e.repeat) return; // Stufen: ein Tastendruck = eine Stufe
    fn();
  });

  // S6: Klick (ohne Ziehen) mit der linken Maustaste
  let unten = null;
  leinwand.addEventListener('pointerdown', (e) => { if (e.button === 0) unten = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  leinwand.addEventListener('pointerup', (e) => {
    if (e.button !== 0 || !unten) return;
    const klick = Math.hypot(e.clientX - unten.x, e.clientY - unten.y) < 6 && performance.now() - unten.t < 400;
    unten = null;
    if (klick && tasten.klick) tasten.klick(e.clientX, e.clientY);
  });

  leinwand.addEventListener('pointerdown', (e) => {
    if (e.button !== 2) return;
    const p = kartenPunkt(e.clientX, e.clientY);
    if (!p) return; // Klick in den Himmel über dem Horizont
    sende({ art: 'route', punkte: [p], anhaengen: e.shiftKey });
    klickPuls(p.x, p.y);
  });
}
