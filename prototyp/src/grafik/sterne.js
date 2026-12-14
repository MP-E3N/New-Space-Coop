// ZWECK: Sternenhintergrund mit ein paar schwachen Nebelflecken.
// LIEFERT: erstelleSterne() → { gruppe, folge(kameraPosition) }
// REGEL: Die Gruppe wandert jedes Bild mit der Kamera mit → die Sterne sind „unendlich weit weg“ (keine Verschiebung beim
//        Fahren). Ohne Tiefentest und vor allem anderen gezeichnet, ohne Nebel (fog: false).
// Zufall: fester Startwert (immer derselbe Himmel). Der Zufall kommt aus sim/zufall.js, ändert aber nichts an der Welt.

import * as THREE from 'three';
import { erstelleZufall, zufallsZahl } from '../sim/zufall.js';
import { leuchtTextur } from './leuchtbild.js';

const R = 1000;

export function erstelleSterne() {
  const gruppe = new THREE.Group();
  const z = erstelleZufall(20261213);
  const zz = () => zufallsZahl(z);

  function aufKugel() {
    const u = zz() * 2 - 1, phi = zz() * Math.PI * 2, r = Math.sqrt(1 - u * u);
    return [r * Math.cos(phi) * R, u * R, r * Math.sin(phi) * R];
  }

  function schicht(anzahl, groesse, hell) {
    const pos = new Float32Array(anzahl * 3), farbe = new Float32Array(anzahl * 3);
    for (let i = 0; i < anzahl; i++) {
      pos.set(aufKugel(), i * 3);
      const b = hell * (0.3 + 0.7 * zz() ** 2), ton = zz();
      const f = ton < 0.2 ? [0.8, 0.9, 1.2] : ton > 0.86 ? [1.2, 1.0, 0.75] : [1, 1, 1];
      farbe.set([b * f[0], b * f[1], b * f[2]], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(farbe, 3));
    const mat = new THREE.PointsMaterial({
      size: groesse, sizeAttenuation: false, vertexColors: true, map: leuchtTextur(),
      transparent: true, depthWrite: false, depthTest: false, fog: false, blending: THREE.AdditiveBlending,
    });
    const punkte = new THREE.Points(geo, mat);
    punkte.frustumCulled = false;
    punkte.renderOrder = -10;
    gruppe.add(punkte);
  }
  schicht(5000, 2.2, 0.75);
  schicht(700, 3.6, 1.0);
  schicht(70, 5.5, 1.1);

  // Nebelflecken: große, sehr schwache Leuchtflecken (geben dem leeren Raum etwas Tiefe)
  const toene = [0x5a3a8a, 0x2a4a8a, 0x7a3a4a, 0x2a6a7a];
  for (let i = 0; i < 9; i++) {
    const mat = new THREE.SpriteMaterial({
      map: leuchtTextur(), color: toene[i % toene.length], transparent: true, opacity: 0.09 + zz() * 0.08,
      blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false,
    });
    const fleck = new THREE.Sprite(mat);
    fleck.position.set(...aufKugel());
    const g = 500 + zz() * 900;
    fleck.scale.set(g, g * (0.5 + zz() * 0.5), 1);
    fleck.renderOrder = -11;
    fleck.frustumCulled = false;
    gruppe.add(fleck);
  }

  return { gruppe, folge(p) { gruppe.position.copy(p); } };
}
