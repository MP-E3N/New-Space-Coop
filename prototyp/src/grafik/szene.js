// ZWECK: Renderer, Szene, Kamera-Objekt und Licht.
// LIEFERT: erstelleSzene(leinwand) → { renderer, scene, camera }
// ACHSEN: Three.js x = Osten (Sim x), y = oben, z = Süden (Sim y = −z). Siehe lage.js.

import * as THREE from 'three';

export const HINTERGRUND = 0x020306;

export function erstelleSzene(leinwand) {
  const renderer = new THREE.WebGLRenderer({ canvas: leinwand, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(HINTERGRUND);
  // Nebel nur für Gitter, Kielspur und Schiffe in der Ferne (Sterne haben fog: false). Die Kamera setzt near/far je Zoom.
  scene.fog = new THREE.Fog(HINTERGRUND, 3000, 14000);

  const camera = new THREE.PerspectiveCamera(48, 1, 5, 80000);

  // WARUM feste Lichtrichtung in der Welt: dreht man die Kamera, wandern Licht und Schatten am Rumpf → man sieht die Form.
  const sonne = new THREE.DirectionalLight(0xfff0dc, 2.8);
  sonne.position.set(-0.55, 0.75, 0.35);
  scene.add(sonne, new THREE.HemisphereLight(0x8aa0c8, 0x20160e, 0.55));

  function groesse() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', groesse);
  groesse();

  return { renderer, scene, camera };
}
