// übernommen aus Schwarmfront src/grafik/waffen/raketengrafik.js (Kopie vom 2026-12-15).
// Übernommen (Rechenwege wie im Original): Raketenkörper als InstancedMesh (Zylinder + Spitze + Flossen), Antriebs-Glühpunkt mit
//   Mindestgröße in Pixeln (gluehMaterial), Rauchfahne aus Puffs, die IN DER WELT stehen bleiben (Ring fester Größe, rauchMaterial).
// Angepasst an Flottenbund (S6): liest welt.raketen (Objekte mit id, x, y, vorX, vorY, vx, vy, seite) statt Schwarmfronts Pool aus
//   Float32Arrays; Sim ist flach → Three (x, HOEHE, −y); alle Größen × MASSSTAB (Kamera steht 1–4 km weit weg, wie flakgrafik.js);
//   Glühen: eigene Raketen weiß-gelb, feindliche rot (Schwarmfront: Feind grün); Rauch-Zustand je Raketen-Id statt je Slot.
// LIEFERT: erstelleRaketenGrafik(scene, { seite }) → { aktualisiere(welt, alpha, dt), zaehler }
// REGEL: liest nur, einmal pro Bild. Vorräte fester Größe, keine Lichter. uPixel/uSonne setzt die Flak-Grafik je Bild (shader.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { gluehMaterial, rauchMaterial } from './shader.js';

const MASSSTAB = 2.5, HOEHE = 12, MAX = 64;
const KOERPER = { laenge: 9 * MASSSTAB, r: 0.35 * MASSSTAB, spitze: 2 * MASSSTAB };
const GLUEH = { groesse: 2.2 * MASSSTAB, minPx: 3, eigen: [3.2, 3.0, 2.2], feind: [3.4, 0.9, 0.6], rand: [1.0, 0.45, 0.15], flackern: 0.12 };
// Rauch wie im Original (10 m Abstand, r0 6, rMax 12, 1,6 s), nur × MASSSTAB. 64 Raketen × 320 m/s / 25 m × 1,6 s ≈ 1300 < 2048.
const RAUCH = { max: 2048, abstand: 10 * MASSSTAB, leben: 1.6, r0: 6 * MASSSTAB, rMax: 12 * MASSSTAB, deckkraft: 0.3, glut: 0.5, glutDauer: 0.2 };

/** Raketenkörper: Zylinder + Spitze + 4 Flossen, Achse +Z (Spitze vorne), Ursprung = Heck (Original). */
function koerperGeometrie() {
  const L = KOERPER.laenge, r = KOERPER.r, sp = KOERPER.spitze;
  const rumpf = new THREE.CylinderGeometry(r, r, L - sp, 10, 1); rumpf.rotateX(Math.PI / 2); rumpf.translate(0, 0, (L - sp) / 2);
  const spitze = new THREE.ConeGeometry(r, sp, 10, 1); spitze.rotateX(Math.PI / 2); spitze.translate(0, 0, L - sp / 2);
  const f1 = new THREE.BoxGeometry(2.2 * r + 1.4 * MASSSTAB, 0.07 * MASSSTAB, 1.6 * MASSSTAB); f1.translate(0, 0, 0.8 * MASSSTAB);
  const f2 = new THREE.BoxGeometry(0.07 * MASSSTAB, 2.2 * r + 1.4 * MASSSTAB, 1.6 * MASSSTAB); f2.translate(0, 0, 0.8 * MASSSTAB);
  const teile = [rumpf, spitze, f1, f2].map((g) => g.index ? g.toNonIndexed() : g);
  for (const g of teile) g.deleteAttribute('uv');
  const m = mergeGeometries(teile);
  for (const g of teile) g.dispose();
  return m;
}

/** Billboard-Quad als InstancedBufferGeometry (Original). */
function quad(attribute, max) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
  g.setIndex([0, 1, 2, 2, 1, 3]);
  const puffer = {};
  for (const [name, n] of Object.entries(attribute)) {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n);
    a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); puffer[name] = a;
  }
  g.instanceCount = 0;
  return { g, puffer };
}

export function erstelleRaketenGrafik(scene, { seite = 'spieler' } = {}) {
  const mat = new THREE.MeshStandardMaterial({ color: 0x4a4d46, metalness: 0.55, roughness: 0.55 });
  const koerper = new THREE.InstancedMesh(koerperGeometrie(), mat, MAX);
  koerper.count = 0; koerper.frustumCulled = false; koerper.name = 'raketen'; koerper.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(koerper);
  const glueh = quad({ aPos: 3, aGroesse: 1, aFarbe: 3 }, MAX);
  const gluehNetz = new THREE.Mesh(glueh.g, gluehMaterial({ minPx: GLUEH.minPx, rand: GLUEH.rand }));
  gluehNetz.frustumCulled = false; gluehNetz.renderOrder = 11; gluehNetz.name = 'raketen-gluehen'; scene.add(gluehNetz);
  const rauch = quad({ aPos: 3, aRadius: 1, aAlpha: 1, aGlut: 1, aSaat: 1 }, RAUCH.max);
  const rauchNetz = new THREE.Mesh(rauch.g, rauchMaterial());
  rauchNetz.frustumCulled = false; rauchNetz.renderOrder = 10; rauchNetz.name = 'raketen-rauch'; scene.add(rauchNetz);

  const zaehler = { raketen: 0, puffs: 0, ueberschrieben: 0 };
  const R = { pos: new Float32Array(RAUCH.max * 3), alter: new Float32Array(RAUCH.max).fill(99), saat: new Float32Array(RAUCH.max), zeiger: 0 };
  const letzter = new Map(); // Raketen-Id → [x, y, z] des letzten Puffs
  let saatZaehler = 0, uhr = 0;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), d = new THREE.Vector3(), eins = new THREE.Vector3(1, 1, 1);
  const VOR = new THREE.Vector3(0, 0, 1);

  function neuerPuff(x, y, z) {
    const k = R.zeiger; R.zeiger = (k + 1) % RAUCH.max;
    if (R.alter[k] < RAUCH.leben) zaehler.ueberschrieben++;
    R.pos[k * 3] = x; R.pos[k * 3 + 1] = y; R.pos[k * 3 + 2] = z; R.alter[k] = 0;
    R.saat[k] = (saatZaehler = (saatZaehler + 0.618034) % 1); zaehler.puffs++;
  }

  function aktualisiere(welt, alpha, dt) {
    uhr += dt;
    const GP = glueh.puffer.aPos.array, GG = glueh.puffer.aGroesse.array, GF = glueh.puffer.aFarbe.array;
    const lebend = new Set();
    let n = 0;
    for (const r of welt.raketen ?? []) {
      if (n >= MAX) break;
      lebend.add(r.id);
      p.set(r.vorX + (r.x - r.vorX) * alpha, HOEHE, -(r.vorY + (r.y - r.vorY) * alpha));
      d.set(r.vx, 0, -r.vy);
      const v = d.length() || 1;
      d.multiplyScalar(1 / v);
      p.addScaledVector(d, -KOERPER.laenge); // Heck hinter dem Sim-Punkt (Spitze = Sim-Punkt)
      // Rauch ab dem Heck alle RAUCH.abstand m (Original; Deckel 16 je Bild gegen Puff-Lawinen nach einer Pause)
      let l = letzter.get(r.id);
      if (!l) { l = [p.x, p.y, p.z]; letzter.set(r.id, l); }
      const sx = p.x - l[0], sy = p.y - l[1], sz = p.z - l[2], weg = Math.hypot(sx, sy, sz);
      if (weg >= RAUCH.abstand) {
        const k = Math.min(16, Math.floor(weg / RAUCH.abstand));
        for (let m = 1; m <= k; m++) { const t = m * RAUCH.abstand / weg; neuerPuff(l[0] + sx * t, l[1] + sy * t, l[2] + sz * t); }
        const t = k * RAUCH.abstand / weg;
        if (k === 16) { l[0] = p.x; l[1] = p.y; l[2] = p.z; } else { l[0] += sx * t; l[1] += sy * t; l[2] += sz * t; }
      }
      q.setFromUnitVectors(VOR, d);
      m4.compose(p, q, eins);
      koerper.setMatrixAt(n, m4);
      GP[n * 3] = p.x - d.x * 2; GP[n * 3 + 1] = p.y - d.y * 2; GP[n * 3 + 2] = p.z - d.z * 2;
      GG[n] = GLUEH.groesse * (1 + GLUEH.flackern * Math.sin(uhr * 53 + r.id * 1.7));
      const f = r.seite === seite ? GLUEH.eigen : GLUEH.feind;
      GF[n * 3] = f[0]; GF[n * 3 + 1] = f[1]; GF[n * 3 + 2] = f[2];
      n++;
    }
    for (const id of letzter.keys()) if (!lebend.has(id)) letzter.delete(id);
    koerper.count = n; koerper.instanceMatrix.needsUpdate = n > 0;
    glueh.g.instanceCount = zaehler.raketen = n;
    glueh.puffer.aPos.needsUpdate = glueh.puffer.aGroesse.needsUpdate = glueh.puffer.aFarbe.needsUpdate = true;
    // Rauch: lebende Puffs dicht in die Attribute (Original)
    const RP = rauch.puffer.aPos.array, RR = rauch.puffer.aRadius.array, RA = rauch.puffer.aAlpha.array, RG = rauch.puffer.aGlut.array, RS = rauch.puffer.aSaat.array;
    let w = 0;
    for (let k = 0; k < RAUCH.max; k++) {
      const a = R.alter[k];
      if (a >= RAUCH.leben) continue;
      R.alter[k] = a + dt;
      const u = a / RAUCH.leben;
      RP[w * 3] = R.pos[k * 3]; RP[w * 3 + 1] = R.pos[k * 3 + 1]; RP[w * 3 + 2] = R.pos[k * 3 + 2];
      RR[w] = RAUCH.r0 + (RAUCH.rMax - RAUCH.r0) * (1 - Math.exp(-a / 0.6));
      RA[w] = Math.min(1, a / 0.05) * RAUCH.deckkraft * (1 - u) ** 1.5;
      RG[w] = Math.max(0, 1 - a / RAUCH.glutDauer) * RAUCH.glut;
      RS[w] = R.saat[k];
      w++;
    }
    rauch.g.instanceCount = w;
    for (const k in rauch.puffer) rauch.puffer[k].needsUpdate = w > 0;
  }

  return { aktualisiere, zaehler };
}
