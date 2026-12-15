// ZWECK: Marken über fremden Schiffen (S5): eine rote Raute, immer gleich groß auf dem Schirm, über jedem heilen Gegner.
// LIEFERT: erstelleFeindMarken(scene, camera, { schiffId }) → { aktualisiere(welt, alpha) }
// WARUM: Mit mehreren Gegnern, darunter 140-m-Fregatten, sieht man aus der Übersicht (10 km) keinen einzigen. Die Marke zeigt,
//        wo sie sind. Kreuzer = große Raute, Fregatte = kleine. Ist das Schiff selbst groß genug im Bild, blendet die Marke aus,
//        damit sie das Modell nicht verdeckt.
// REGEL: liest den Sim-Zustand nur. Neue Runde (welt.runde) → Marken neu.

import * as THREE from 'three';
import { TYP } from '../sim/schiff.js';
import { lageSchiff } from './lage.js';

const GROESSE = { kreuzer: 0.05, fregatte: 0.034 };  // Anteil der Bildhöhe (sizeAttenuation aus)
const SICHTBAR_AB = 0.06;                            // Schiffslänge / Abstand: darüber ist das Modell selbst gut zu sehen

let textur = null;
function rautenTextur() {
  if (textur) return textur;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.lineJoin = 'miter';
  g.beginPath(); g.moveTo(32, 5); g.lineTo(59, 32); g.lineTo(32, 59); g.lineTo(5, 32); g.closePath(); g.stroke();
  g.fillStyle = '#ffffff'; g.fillRect(28, 28, 8, 8);
  textur = new THREE.CanvasTexture(c);
  textur.colorSpace = THREE.SRGBColorSpace;
  return textur;
}

export function erstelleFeindMarken(scene, camera, { schiffId }) {
  const marken = new Map(); // id → Sprite
  let runde = null;

  function aktualisiere(welt, alpha) {
    if (welt.runde !== runde) {
      runde = welt.runde;
      for (const [, m] of marken) scene.remove(m);
      marken.clear();
    }
    for (const s of welt.schiffe) {
      if (s.id === schiffId || s.seite === 'spieler') continue;
      let m = marken.get(s.id);
      if (!m) {
        m = new THREE.Sprite(new THREE.SpriteMaterial({
          map: rautenTextur(), color: 0xff5a3a, transparent: true, depthTest: false, depthWrite: false, fog: false, sizeAttenuation: false,
        }));
        m.renderOrder = 10;
        const gr = GROESSE[s.typ] ?? GROESSE.fregatte;
        m.scale.set(gr, gr, 1);
        scene.add(m);
        marken.set(s.id, m);
      }
      const t = TYP(s), lage = lageSchiff(s, alpha);
      m.position.set(lage.x, t.hoehe * 2, lage.z);
      const d = camera.position.distanceTo(m.position) || 1;
      const deckt = Math.min(1, Math.max(0, (t.laenge / d - SICHTBAR_AB * 0.6) / (SICHTBAR_AB * 0.4))); // 0 klein … 1 groß im Bild
      m.material.opacity = 0.9 * (1 - deckt);
      m.visible = !s.zerstoert && m.material.opacity > 0.02;
    }
  }

  return { aktualisiere };
}
