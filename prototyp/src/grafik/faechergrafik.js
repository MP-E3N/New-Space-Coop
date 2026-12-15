// ZWECK: Schussfächer der eigenen Waffen auf der Karte (S3): je Waffe ein flacher Fächer bis zur Reichweite.
//        Geladen = kräftig bernsteinfarben, beim Nachladen blass mit einem Fortschrittsbogen am Rand.
// LIEFERT: erstelleFaecherGrafik(scene, { schiffId }) → { aktualisiere(welt, alpha) }
// REGEL: liest den Sim-Zustand nur. Geometrie einmal je Waffe gebaut (lokal zum Schiff), je Bild nur Lage/Farbe/drawRange.
// WARUM knapp über dem Gitter: dort liegen auch Route und Wegpunkte — alles, was „Karte“ ist, auf einer Ebene.

import * as THREE from 'three';
import { WAFFEN_DATEN } from '../sim/waffen.js';
import { GITTER_HOEHE } from './karte.js';
import { lageSchiff, drehungY } from './lage.js';

const SEGMENTE = 48;
const FARBE = 0xffb84a;

/** Punkte eines Bogens im Schiffsrahmen (Modell schaut nach −z): Winkel relativ zum Bug, rechts positiv. */
function bogenPunkte(mitte, halb, radius) {
  const p = [];
  for (let i = 0; i <= SEGMENTE; i++) {
    const a = mitte - halb + (2 * halb * i) / SEGMENTE;
    p.push(new THREE.Vector3(Math.sin(a) * radius, 0, -Math.cos(a) * radius));
  }
  return p;
}

function baueFaecher(w) {
  const D = WAFFEN_DATEN[w.art];
  const gruppe = new THREE.Group();
  const bogen = bogenPunkte(w.richtung, D.bogen, D.reichweite);
  // Fläche: Dreiecksfächer vom Schiff aus
  const ecken = [0, 0, 0];
  for (const p of bogen) ecken.push(p.x, 0, p.z);
  const index = [];
  for (let i = 1; i <= SEGMENTE; i++) index.push(0, i, i + 1);
  const flaecheGeo = new THREE.BufferGeometry();
  flaecheGeo.setAttribute('position', new THREE.Float32BufferAttribute(ecken, 3));
  flaecheGeo.setIndex(index);
  const flaeche = new THREE.Mesh(flaecheGeo, new THREE.MeshBasicMaterial({
    color: FARBE, transparent: true, opacity: 0.06, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  }));
  // Umriss: Schiff → Bogen → Schiff
  const umriss = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), ...bogen, new THREE.Vector3()]),
    new THREE.LineBasicMaterial({ color: FARBE, transparent: true, opacity: 0.5, depthWrite: false }));
  // Ladebalken: derselbe Bogen etwas innen, drawRange = Fortschritt
  const lade = new THREE.Line(new THREE.BufferGeometry().setFromPoints(bogenPunkte(w.richtung, D.bogen, D.reichweite * 0.97)),
    new THREE.LineBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: 0.8, depthWrite: false }));
  gruppe.add(flaeche, umriss, lade);
  gruppe.renderOrder = 2;
  return { gruppe, flaeche, umriss, lade, D };
}

export function erstelleFaecherGrafik(scene, { schiffId }) {
  let faecher = null, wurzel = null;

  function aktualisiere(welt, alpha) {
    const s = welt.schiffe.find((x) => x.id === schiffId);
    if (!s || !s.waffen?.length || s.zerstoert) { if (wurzel) wurzel.visible = false; return; }
    if (!faecher) {
      wurzel = new THREE.Group();
      // S6: Türme schießen rundum — ein 360°-Fächer würde die Karte zudecken, deshalb ohne Fächer (null)
      faecher = s.waffen.map((w) => { if (WAFFEN_DATEN[w.art].turm) return null; const f = baueFaecher(w); wurzel.add(f.gruppe); return f; });
      scene.add(wurzel);
    }
    wurzel.visible = true;
    const lage = lageSchiff(s, alpha);
    wurzel.position.set(lage.x, GITTER_HOEHE + 3, lage.z);
    wurzel.rotation.y = drehungY(lage.kurs);
    s.waffen.forEach((w, i) => {
      const f = faecher[i];
      if (!f) return;
      const geladen = w.nachladen <= 0 && w.salveRest <= 0;
      const anteil = geladen ? 1 : 1 - w.nachladen / f.D.nachladen;
      f.flaeche.material.opacity = geladen ? 0.07 : 0.02;
      f.umriss.material.opacity = geladen ? 0.6 : 0.18;
      f.lade.visible = !geladen;
      f.lade.geometry.setDrawRange(0, Math.max(0, Math.round(anteil * SEGMENTE)) + 1);
    });
  }

  return { aktualisiere };
}
