// ZWECK: Umrechnung Sim → Three.js und weiches Überblenden zwischen zwei Sim-Schritten.
// LIEFERT: lageSchiff(schiff, alpha) → { x, z, kurs } (Three.js-Koordinaten, Kurs in rad wie in der Sim)
//          kurzWinkel(d) → d auf −π … +π · drehungY(kurs) → rotation.y eines Modells, dessen Bug nach −z zeigt
// WARUM Überblenden: Die Sim rechnet 30-mal pro Sekunde, der Bildschirm zeigt 60–144 Bilder. Ohne Überblenden ruckelt es.

export const kurzWinkel = (d) => {
  d = (d + Math.PI) % (Math.PI * 2);
  if (d < 0) d += Math.PI * 2;
  return d - Math.PI;
};

export function lageSchiff(s, alpha) {
  const x = s.vorX + (s.x - s.vorX) * alpha;
  const y = s.vorY + (s.y - s.vorY) * alpha;
  const kurs = s.vorKurs + kurzWinkel(s.kurs - s.vorKurs) * alpha;
  return { x, z: -y, kurs };
}

/** Sim-Kurs 0 = Norden = −z; im Uhrzeigersinn von oben gesehen. */
export const drehungY = (kurs) => -kurs;
