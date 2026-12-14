// ZWECK: Die flache Schlachtkarte: Gitter (fein 500 m, grob 2,5 km) unter den Schiffen und der Kartenrand (20 × 20 km).
// LIEFERT: erstelleKarte(scene) → { aktualisiere(zielX, zielZ) }
// WARUM ein Gitter: Im leeren Raum spürt man Tempo und Kurve nur an etwas, das vorbeizieht.
// WARUM das Gitter mitwandert: Es springt in 2,5-km-Schritten mit der Kamera mit und sieht so endlos aus.
//        Das Gitter liegt unter den Schiffen (GITTER_HOEHE), damit die Schiffe sichtbar darüber schweben.

import * as THREE from 'three';
import { KARTE_HALB } from '../sim/konstanten.js';

const FEIN = 500, GROB = 2500, WEITE = 25000;
export const GITTER_HOEHE = -60;

function gitter(abstand, farbe, deckkraft, ohneVielfacheVon = 0) {
  const p = [];
  for (let v = -WEITE; v <= WEITE; v += abstand) {
    if (ohneVielfacheVon && v % ohneVielfacheVon === 0) continue;
    p.push(v, 0, -WEITE, v, 0, WEITE, -WEITE, 0, v, WEITE, 0, v);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  const mat = new THREE.LineBasicMaterial({ color: farbe, transparent: true, opacity: deckkraft, depthWrite: false });
  return new THREE.LineSegments(geo, mat);
}

export function erstelleKarte(scene) {
  const netz = new THREE.Group();
  netz.add(gitter(FEIN, 0x3a7088, 0.45, GROB), gitter(GROB, 0x4a8aa6, 0.6));
  netz.position.y = GITTER_HOEHE;
  netz.renderOrder = -1;

  const h = KARTE_HALB;
  const randGeo = new THREE.BufferGeometry();
  randGeo.setAttribute('position', new THREE.Float32BufferAttribute([-h, 0, -h, h, 0, -h, h, 0, h, -h, 0, h], 3));
  const rand = new THREE.LineLoop(randGeo, new THREE.LineBasicMaterial({ color: 0xd07a3a, transparent: true, opacity: 0.85 }));
  rand.position.y = GITTER_HOEHE + 1;

  scene.add(netz, rand);
  return {
    aktualisiere(x, z) {
      netz.position.x = Math.round(x / GROB) * GROB;
      netz.position.z = Math.round(z / GROB) * GROB;
    },
  };
}
