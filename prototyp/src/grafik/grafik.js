// ZWECK: Bündelt die ganze 3D-Darstellung. Liest den Sim-Zustand und zeichnet ein Bild.
// LIEFERT: erstelleGrafik(leinwand, { folgeId }) → { zeichne(welt, alpha, dt), nachSchritt(welt) (nach JEDEM Sim-Schritt:
//          Schüsse/Treffer in die Effekte, S3), kamera, waffen,
//          kartenPunkt(clientX, clientY) → { x, y } in Sim-Koordinaten oder null (Klick in den Himmel),
//          klickPuls(x, y) (kurzer Ring an einem Kartenpunkt) }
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

  function zeichne(welt, alpha, dt) {
    const ziel = welt.schiffe.find((s) => s.id === folgeId);
    if (ziel) kamera.aktualisiere(lageSchiff(ziel, alpha), dt);
    schiffe.aktualisiere(welt, alpha, dt);
    routen.aktualisiere(welt, alpha, dt, kamera.abstand);
    faecher.aktualisiere(welt, alpha);
    waffen.aktualisiere(welt, alpha, dt);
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

  return { zeichne, nachSchritt: waffen.nachSchritt, kamera, kartenPunkt, klickPuls: routen.klickPuls, waffen };
}
