// ZWECK: Feste Größen der Simulation: Takt und die Stufen von Schub und Ruder.
// REGEL: src/sim/ kennt kein Three.js, kein DOM und kein Math.random. Alle Größen sind in Metern, Sekunden und Bogenmaß.
// KARTE: flach, x = Osten, y = Norden. Kurs 0 = Norden; der Kurs wächst im Uhrzeigersinn (90° = Osten), wie beim Kompass.

/** Simulationsschritte pro Sekunde. WARUM fest: Gleichlauf für späteren Koop (der Gastgeber rechnet, alle sehen dasselbe). */
export const TAKT = 30;
export const DT = 1 / TAKT;

/** Schubstufen (Maschinentelegraf). Index = Stufe, das Tempo je Stufe steht beim Schiffstyp. */
export const SCHUB_STUFEN = Object.freeze(['STOPP', 'LANGSAM', 'HALB', 'VOLL']);

/** Ruderstufen −2 … +2 → Ausschlag −1 … +1 (negativ = links, positiv = rechts). */
export const RUDER_STUFEN = Object.freeze([
  { stufe: -2, name: 'HART LINKS', ausschlag: -1 },
  { stufe: -1, name: 'LINKS', ausschlag: -0.5 },
  { stufe: 0, name: 'MITTE', ausschlag: 0 },
  { stufe: 1, name: 'RECHTS', ausschlag: 0.5 },
  { stufe: 2, name: 'HART RECHTS', ausschlag: 1 },
]);

export const ruderAusschlag = (stufe) => RUDER_STUFEN[stufe + 2].ausschlag;

/** Halbe Kantenlänge der Schlachtkarte (Karte = 20 × 20 km). In S1 nur Anzeige, das Schiff darf hinausfahren. */
export const KARTE_HALB = 10000;
