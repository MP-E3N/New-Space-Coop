// ZWECK: Marken über fremden Schiffen (S5): eine rote Raute, immer gleich groß auf dem Schirm, über jedem heilen Gegner.
// LIEFERT: erstelleFeindMarken(scene, camera, { schiffId }) → { aktualisiere(welt, alpha) }
// WARUM: Mit mehreren Gegnern, darunter 140-m-Fregatten, sieht man aus der Übersicht (10 km) keinen einzigen. Die Marke zeigt,
//        wo sie sind. Kreuzer = große Raute, Fregatte = kleine. Ist das Schiff selbst groß genug im Bild, blendet die Marke aus,
//        damit sie das Modell nicht verdeckt.
// S6: Gewähltes Ziel (zielId des eigenen Schiffs): Raute bernsteinfarben, dazu ein Zielrahmen aus vier Ecken (nah so groß wie das
//     Schiff, fern fest auf dem Schirm, dreht langsam) und eine gestrichelte Linie vom eigenen Schiff zum Ziel auf der Karte.
// REGEL: liest den Sim-Zustand nur. Neue Runde (welt.runde) → Marken neu.

import * as THREE from 'three';
import { TYP } from '../sim/schiff.js';
import { lageSchiff } from './lage.js';
import { GITTER_HOEHE } from './karte.js';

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

let rahmenBild = null;
function rahmenTextur() {
  if (rahmenBild) return rahmenBild;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.strokeStyle = '#ffffff'; g.lineWidth = 7; g.lineCap = 'square';
  const a = 8, b = 40, e = 120;
  for (const [x, y, dx, dy] of [[a, a, 1, 1], [e, a, -1, 1], [a, e, 1, -1], [e, e, -1, -1]]) {
    g.beginPath(); g.moveTo(x, y + dy * (b - a)); g.lineTo(x, y); g.lineTo(x + dx * (b - a), y); g.stroke();
  }
  rahmenBild = new THREE.CanvasTexture(c);
  rahmenBild.colorSpace = THREE.SRGBColorSpace;
  return rahmenBild;
}
const FEIND = new THREE.Color(0xff5a3a), GEWAEHLT = new THREE.Color(0xffc040);

export function erstelleFeindMarken(scene, camera, { schiffId }) {
  const marken = new Map(); // id → Sprite
  let runde = null;
  // S6: Zielrahmen + Linie
  const rahmen = new THREE.Sprite(new THREE.SpriteMaterial({
    map: rahmenTextur(), color: GEWAEHLT, transparent: true, depthTest: false, depthWrite: false, fog: false, sizeAttenuation: false,
  }));
  rahmen.renderOrder = 11; rahmen.visible = false;
  const linie = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
    new THREE.LineDashedMaterial({ color: GEWAEHLT, dashSize: 120, gapSize: 90, transparent: true, opacity: 0.45, depthWrite: false }));
  linie.frustumCulled = false; linie.visible = false;
  scene.add(rahmen, linie);
  let uhr = 0;

  function aktualisiere(welt, alpha, dt = 1 / 60) {
    uhr += dt;
    const ich = welt.schiffe.find((x) => x.id === schiffId);
    const zielId = ich && !ich.zerstoert ? ich.zielId : null;
    rahmen.visible = false; linie.visible = false;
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
      m.material.color.copy(s.id === zielId ? GEWAEHLT : FEIND);
      if (s.id === zielId && !s.zerstoert) {
        rahmen.visible = true;
        rahmen.position.set(lage.x, t.hoehe, lage.z);
        const gr = Math.max(0.085, 1.5 * t.laenge / d); // fern fest, nah so groß wie das Schiff (Sprite-Maß = Weltgröße / Abstand)
        rahmen.scale.set(gr, gr, 1);
        rahmen.material.rotation = uhr * 0.4;
        const il = lageSchiff(ich, alpha), pos = linie.geometry.attributes.position;
        pos.setXYZ(0, il.x, GITTER_HOEHE + 4, il.z); pos.setXYZ(1, lage.x, GITTER_HOEHE + 4, lage.z); pos.needsUpdate = true;
        linie.computeLineDistances();
        linie.visible = true;
      }
    }
  }

  return { aktualisiere };
}
