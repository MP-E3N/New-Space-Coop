// ZWECK: Bündelt die ganze 3D-Darstellung. Liest den Sim-Zustand und zeichnet ein Bild.
// LIEFERT: erstelleGrafik(leinwand, { folgeId }) → { zeichne(welt, alpha, dt), nachSchritt(welt) (nach JEDEM Sim-Schritt:
//          Schüsse/Treffer in die Effekte, S3), kamera, waffen,
//          kartenPunkt(clientX, clientY) → { x, y } in Sim-Koordinaten oder null (Klick in den Himmel),
//          klickPuls(x, y) (kurzer Ring an einem Kartenpunkt) }
// S4: Zerstörung = große Explosion (flakgrafik.explosion) und danach eine Kette kleinerer Explosionen längs des Rumpfs.
// S5: Feindmarken (rote Rauten über Gegnern), Explosionskette nach Schiffsgröße.
// S6: Raketen (raketengrafik.js, Schwarmfront-Kopie), Zielrahmen (feindmarken.js) und schiffAmPunkt(clientX, clientY, welt) → id | null
//     (Linksklick wählt ein Ziel: nächster Gegner, dessen Raute oder Rumpf auf dem Schirm höchstens ein paar Pixel entfernt ist).
// REGEL: Nur lesen. Die Grafik ändert die Welt nie (Koop: Mitspieler zeichnen später einen empfangenen Zustand).

import * as THREE from 'three';
import { erstelleSzene } from './szene.js';
import { erstelleSterne } from './sterne.js';
import { erstelleKarte, GITTER_HOEHE } from './karte.js';
import { erstelleSchiffGrafik } from './schiffgrafik.js';
import { erstelleRoutenGrafik } from './routengrafik.js';
import { erstelleKamera } from './kamera.js';
import { lageSchiff } from './lage.js';
import { erstelleFaecherGrafik } from './faechergrafik.js';
import { erstelleFlakGrafik } from './waffen/flakgrafik.js';
import { SCHIFFSTYPEN } from '../sim/schiffstypen.js';
import { erstelleFeindMarken } from './feindmarken.js';
import { erstelleRaketenGrafik } from './waffen/raketengrafik.js';

export function erstelleGrafik(leinwand, { folgeId }) {
  const { renderer, scene, camera } = erstelleSzene(leinwand);
  const sterne = erstelleSterne();
  scene.add(sterne.gruppe);
  const karte = erstelleKarte(scene);
  const schiffe = erstelleSchiffGrafik(scene);
  const routen = erstelleRoutenGrafik(scene, { schiffId: folgeId });
  const kamera = erstelleKamera(camera, leinwand, scene);
  const faecher = erstelleFaecherGrafik(scene, { schiffId: folgeId });
  const waffen = erstelleFlakGrafik(scene, camera); // S3: Schwarmfront-Optik (gekürzte Kopie)
  const marken = erstelleFeindMarken(scene, camera, { schiffId: folgeId }); // S5
  const raketen = erstelleRaketenGrafik(scene, { seite: 'spieler' }); // S6

  // S4: Explosionskette beim Untergang. Nur Grafik: eigener fester Zufall, Zeit läuft mit dem Bild (nicht mit der Sim).
  let kette = [], kz = 99173;
  const rnd = () => { kz = (kz * 1103515245 + 12345) >>> 0; return kz / 4294967296; };
  const EP = new THREE.Vector3();
  function untergang(z, welt) {
    // S5: Größe nach Schiffsklasse (Fregatte 140 m → kleinere, kürzere Kette)
    const typ = SCHIFFSTYPEN[welt.schiffe.find((s) => s.id === z.id)?.typ] ?? SCHIFFSTYPEN.kreuzer;
    const L = typ.laenge, f = Math.sqrt(L / 320), n = Math.round(9 * f);
    const fx = Math.sin(z.kurs), fy = Math.cos(z.kurs);
    kette.push({ t: 0, x: z.x, y: z.y, g: 7 * f, gross: true });
    for (let i = 0; i < n; i++) {
      const l = (rnd() - 0.5) * L * 0.9;
      kette.push({ t: 0.25 + i * 0.28 + rnd() * 0.2, x: z.x + fx * l, y: z.y + fy * l, g: (1.5 + rnd() * 2) * f, gross: i % 3 === 2 });
    }
    kette.push({ t: 0.25 + n * 0.28 + 0.6, x: z.x, y: z.y, g: 9 * f, gross: true });
  }
  function nachSchritt(welt) {
    waffen.nachSchritt(welt);
    schiffe.nachSchritt(welt);
    for (const z of welt.ereignisse?.zerstoert ?? []) untergang(z, welt);
  }
  function fuehreKette(dt) {
    if (!kette.length) return;
    for (const k of kette) k.t -= dt;
    for (const k of kette) {
      if (k.t > 0) continue;
      EP.set(k.x, 14, -k.y);
      if (k.gross) waffen.explosion(EP, k.g); else waffen.puff(EP, k.g * 2.5);
    }
    kette = kette.filter((k) => k.t > 0);
  }

  function zeichne(welt, alpha, dt) {
    const ziel = welt.schiffe.find((s) => s.id === folgeId);
    if (ziel) kamera.aktualisiere(lageSchiff(ziel, alpha), dt);
    schiffe.aktualisiere(welt, alpha, dt);
    routen.aktualisiere(welt, alpha, dt, kamera.abstand);
    faecher.aktualisiere(welt, alpha);
    fuehreKette(dt);
    waffen.aktualisiere(welt, alpha, dt);
    marken.aktualisiere(welt, alpha, dt); // nach der Kamera: braucht deren Abstand
    raketen.aktualisiere(welt, alpha, dt);
    karte.aktualisiere(camera.position.x, camera.position.z);
    sterne.folge(camera.position);
    renderer.render(scene, camera);
  }

  // Bildschirmpunkt → Punkt auf der Kartenebene (dieselbe Höhe, in der Route und Gitter liegen)
  const strahl = new THREE.Raycaster(), ndc = new THREE.Vector2(), treffer = new THREE.Vector3();
  const ebene = new THREE.Plane(new THREE.Vector3(0, 1, 0), -GITTER_HOEHE);
  function kartenPunkt(clientX, clientY) {
    const r = leinwand.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    strahl.setFromCamera(ndc, camera);
    if (!strahl.ray.intersectPlane(ebene, treffer)) return null;
    return { x: treffer.x, y: -treffer.z };
  }

  /** S6: Welcher heile Gegner liegt auf dem Schirm am nächsten am Klickpunkt? Fangradius: 28 px oder der halbe Rumpf. */
  const proj = new THREE.Vector3();
  function schiffAmPunkt(clientX, clientY, welt) {
    const r = leinwand.getBoundingClientRect();
    let best = null, bestPx = Infinity;
    for (const s of welt.schiffe) {
      if (s.id === folgeId || s.seite === 'spieler' || s.zerstoert) continue;
      proj.set(s.x, SCHIFFSTYPEN[s.typ].hoehe, -s.y);
      const tiefe = proj.distanceTo(camera.position);
      proj.project(camera);
      if (proj.z > 1) continue; // hinter der Kamera
      const px = Math.hypot((proj.x + 1) / 2 * r.width + r.left - clientX, (1 - proj.y) / 2 * r.height + r.top - clientY);
      const rumpfPx = SCHIFFSTYPEN[s.typ].laenge / 2 / tiefe / (2 * Math.tan(camera.fov * Math.PI / 360)) * r.height;
      if (px <= Math.max(28, rumpfPx) && px < bestPx) { best = s.id; bestPx = px; }
    }
    return best;
  }

  return { zeichne, nachSchritt, kamera, kartenPunkt, klickPuls: routen.klickPuls, waffen, raketen, schiffAmPunkt };
}
