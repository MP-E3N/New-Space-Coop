// ZWECK: Hängt die aus Schwarmfront kopierte Kamera (schwarmkamera.js) an Flottenbund: Schiffslage aus der Sim, Maus, Nebel.
// LIEFERT: erstelleKamera(camera, leinwand, scene) → { aktualisiere(ziel {x, z, kurs}, dt), umschalten() → modus,
//          get modus, get abstand }
// MODI (wie Schwarmfront, C schaltet weiter): verfolger (hinten oben) · weit (Übersicht) · frei (Maus ziehen = drehen,
//       Rad = Zoom). Ziehen oder Mausrad schaltet von selbst auf frei. Start: frei, hinter und über dem Schiff (gut für Wegpunkte).
// WARUM ausgetauscht (S2c, Nutzer): die eigene Kamera drehte beim Ziehen „invertiert“ und sprang; Schwarmfronts ist weich.
// REGEL: Rechtsklick ist für Wegpunkte reserviert, daher nur linke Maustaste (wie in Schwarmfront src/eingabe.js).

import * as THREE from 'three';
import { erstelleKamera as erstelleSchwarmKamera } from './schwarmkamera.js';

const START = { gier: Math.PI, nick: 0.78, abstand: 1900 }; // m; gier π = hinter dem Schiff

export function erstelleKamera(camera, leinwand, scene) {
  const kam = erstelleSchwarmKamera(camera);
  const skala = 320 / 150; // Kreuzer-Länge / Schwarmfront-Bezug
  kam.setzeSkala(skala);
  kam.setzeFrei(START.gier, START.nick, START.abstand / skala);

  // Maus sammeln wie Schwarmfront src/eingabe.js (Bewegung seit dem letzten Bild)
  const maus = { dx: 0, dy: 0, rad: 0 };
  let zieht = false;
  leinwand.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    zieht = true; try { leinwand.setPointerCapture(e.pointerId); } catch { /* nicht nötig */ }
    document.body.classList.add('zieht');
  });
  const loslassen = () => { zieht = false; document.body.classList.remove('zieht'); };
  leinwand.addEventListener('pointerup', loslassen);
  leinwand.addEventListener('pointercancel', loslassen);
  leinwand.addEventListener('pointermove', (e) => { if (zieht) { maus.dx += e.movementX; maus.dy += e.movementY; } });
  leinwand.addEventListener('wheel', (e) => { e.preventDefault(); maus.rad += Math.sign(e.deltaY); }, { passive: false });
  leinwand.addEventListener('contextmenu', (e) => e.preventDefault());

  // Schiffslage für die Kopie: Position + Drehung. Schwarmfront-Modelle zeigen nach +z, unsere nach −z → um π gedreht.
  const pos = new THREE.Vector3(), rot = new THREE.Quaternion(), HOCH = new THREE.Vector3(0, 1, 0);
  let abstand = START.abstand;

  function aktualisiere(ziel, dt) {
    if ((maus.dx || maus.dy || maus.rad) && kam.modus() !== 'frei') kam.setzeModus('frei');
    pos.set(ziel.x, 0, ziel.z);
    rot.setFromAxisAngle(HOCH, Math.PI - ziel.kurs);
    kam.update(dt, pos, rot, { maus });
    maus.dx = 0; maus.dy = 0; maus.rad = 0;
    // Sichtweite und Nebel nach dem echten Abstand (Flottenbund: Karte bis 20 km)
    abstand = camera.position.distanceTo(pos);
    camera.near = Math.max(2, abstand / 150);
    camera.far = abstand * 30 + 40000;
    camera.updateProjectionMatrix();
    scene.fog.near = abstand * 1.6;
    scene.fog.far = abstand * 6.5;
  }

  return {
    aktualisiere,
    umschalten: () => kam.naechsterModus(),
    get modus() { return kam.modus(); },
    get abstand() { return abstand; },
  };
}
