// ZWECK: Zufall mit festem Startwert für die Simulation (statt Math.random).
// LIEFERT: erstelleZufall(seed) → { s } (reine Daten, lässt sich mit dem Weltzustand kopieren/übertragen)
//          zufallsZahl(z) → 0..1 (schreitet z.s fort) · zufallsBereich(z, a, b) → a..b
// WARUM Zustand als Zahl statt Funktion: Für Koop muss der Gastgeber den ganzen Weltzustand als Daten weitergeben können.
// Verfahren: mulberry32 (wie Schwarmfront src/sim/zufall.js, dort als Funktion; hier als Datenobjekt neu geschrieben).

export function erstelleZufall(seed = 1) {
  return { s: seed >>> 0 };
}

export function zufallsZahl(z) {
  z.s = (z.s + 0x6d2b79f5) >>> 0;
  let t = z.s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const zufallsBereich = (z, a, b) => a + (b - a) * zufallsZahl(z);
