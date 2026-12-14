// ZWECK: Zeigt die Route des eigenen Schiffs auf der Karte (S2): gestrichelte Linie Schiff → Wegpunkte, nummerierte Ringe,
//        das aktuelle Ziel heller und pulsierend, ein Lot vom Schiff auf die Karte und einen kurzen Puls beim Rechtsklick.
// LIEFERT: erstelleRoutenGrafik(scene, { schiffId }) → { aktualisiere(welt, alpha, dt, abstand), klickPuls(x, y) }
//          x, y = Sim-Koordinaten. abstand = Kamera-Abstand (Ringe und Striche wachsen beim Herauszoomen mit).
// REGEL: liest den Sim-Zustand nur. Alles liegt auf der Kartenebene (knapp über dem Gitter). Vorräte fester Größe,
//        keine neuen Objekte je Bild.

import * as THREE from 'three';
import { ROUTE } from '../sim/route.js';
import { GITTER_HOEHE } from './karte.js';
import { lageSchiff } from './lage.js';

const H = GITTER_HOEHE + 3;
const FARBE = 0xffb84a, FARBE_AKTIV = 0xffe6a8;
const MAX = ROUTE.maxPunkte;

function zahlTextur(n) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.font = 'bold 40px Consolas, monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 6;
  g.strokeStyle = 'rgba(0,0,0,0.85)';
  g.strokeText(String(n), 32, 34);
  g.fillStyle = '#ffd890';
  g.fillText(String(n), 32, 34);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const flacherRing = (innen, aussen, farbe, deckkraft) => {
  const geo = new THREE.RingGeometry(innen, aussen, 48);
  geo.rotateX(-Math.PI / 2);
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
    color: farbe, transparent: true, opacity: deckkraft, side: THREE.DoubleSide, depthWrite: false,
  }));
};

export function erstelleRoutenGrafik(scene, { schiffId }) {
  const gruppe = new THREE.Group();
  scene.add(gruppe);

  // Lot: Schiff → Karte, mit kleinem Fußring (zeigt, wo das Schiff auf der Karte steht)
  const lotGeo = new THREE.BufferGeometry();
  lotGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
  // WARUM bläulich (Farbe der Kielspur): der Fußring soll nicht wie ein Wegpunkt aussehen
  const lot = new THREE.Line(lotGeo, new THREE.LineBasicMaterial({ color: 0x8cc8ff, transparent: true, opacity: 0.3, depthWrite: false }));
  lot.frustumCulled = false;
  const fuss = flacherRing(44, 50, 0x8cc8ff, 0.3);
  gruppe.add(lot, fuss);

  // Routenlinie (Strichlinie) mit eigener Streckenlänge je Punkt (lineDistance), ohne neue Puffer je Bild
  const pos = new Float32Array((MAX + 1) * 3), strecke = new Float32Array(MAX + 1);
  const linieGeo = new THREE.BufferGeometry();
  linieGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  linieGeo.setAttribute('lineDistance', new THREE.BufferAttribute(strecke, 1).setUsage(THREE.DynamicDrawUsage));
  linieGeo.setDrawRange(0, 0);
  const linienStoff = new THREE.LineDashedMaterial({ color: FARBE, dashSize: 90, gapSize: 60, transparent: true, opacity: 0.9, depthWrite: false });
  const linie = new THREE.Line(linieGeo, linienStoff);
  linie.frustumCulled = false;
  gruppe.add(linie);

  // Wegpunkt-Marken: Ring + Nummer
  const marken = [];
  for (let i = 0; i < MAX; i++) {
    const ring = flacherRing(70, 96, FARBE, 0.85);
    const zahl = new THREE.Sprite(new THREE.SpriteMaterial({ map: zahlTextur(i + 1), sizeAttenuation: false, depthTest: false, transparent: true }));
    zahl.center.set(0.5, -0.35);
    zahl.scale.set(0.032, 0.032, 1);
    zahl.renderOrder = 5;
    ring.visible = zahl.visible = false;
    gruppe.add(ring, zahl);
    marken.push({ ring, zahl });
  }

  // Klick-Puls
  const puls = flacherRing(80, 100, FARBE_AKTIV, 0);
  puls.visible = false;
  gruppe.add(puls);
  let pulsAlter = 1;

  let uhr = 0;

  function aktualisiere(welt, alpha, dt, abstand) {
    uhr += dt;
    const s = welt.schiffe.find((x) => x.id === schiffId);
    gruppe.visible = !!s;
    if (!s) return;
    // Maßstab der Marken. S4b (Nutzer: „Wegpunkte beim Rauszoomen nicht so riesig“): wachsen nur noch mit der Wurzel des
    // Abstands und höchstens auf das 2,2-Fache — vorher linear bis 7-fach, ein Ring war dann fast 1 km groß.
    const m = Math.max(0.6, Math.min(2.2, Math.sqrt(abstand / 1900)));
    const lage = lageSchiff(s, alpha);

    lotGeo.attributes.position.array.set([lage.x, -12, lage.z, lage.x, H, lage.z]);
    lotGeo.attributes.position.needsUpdate = true;
    fuss.position.set(lage.x, H, lage.z);
    fuss.scale.setScalar(m);

    const n = s.route.length;
    pos.set([lage.x, H, lage.z], 0);
    for (let i = 0; i < n; i++) pos.set([s.route[i].x, H, -s.route[i].y], (i + 1) * 3);
    strecke[0] = 0;
    for (let i = 1; i <= n; i++) {
      strecke[i] = strecke[i - 1] + Math.hypot(pos[i * 3] - pos[i * 3 - 3], pos[i * 3 + 2] - pos[i * 3 - 1]);
    }
    linieGeo.attributes.position.needsUpdate = true;
    linieGeo.attributes.lineDistance.needsUpdate = true;
    linieGeo.setDrawRange(0, n ? n + 1 : 0);
    linienStoff.dashSize = 90 * m;
    linienStoff.gapSize = 60 * m;

    for (let i = 0; i < MAX; i++) {
      const { ring, zahl } = marken[i];
      const sichtbar = i < n;
      ring.visible = zahl.visible = sichtbar;
      if (!sichtbar) continue;
      ring.position.set(s.route[i].x, H, -s.route[i].y);
      zahl.position.copy(ring.position);
      const aktiv = i === 0;
      ring.scale.setScalar(m * (aktiv ? 1 + 0.12 * Math.sin(uhr * 5) : 1));
      ring.material.color.setHex(aktiv ? FARBE_AKTIV : FARBE);
      ring.material.opacity = aktiv ? 0.95 : 0.6;
    }

    if (pulsAlter < 1) {
      pulsAlter = Math.min(1, pulsAlter + dt / 0.55);
      puls.scale.setScalar(m * (0.4 + 2.2 * pulsAlter));
      puls.material.opacity = 0.9 * (1 - pulsAlter);
      puls.visible = pulsAlter < 1;
    }
  }

  function klickPuls(x, y) {
    puls.position.set(x, H + 1, -y);
    pulsAlter = 0;
    puls.visible = true;
  }

  return { aktualisiere, klickPuls };
}
