// ZWECK: Zeichnet alle Schiffe der Sim als Platzhalter-Modelle, mit Triebwerksglühen, Positionslichtern und Kielspur.
// LIEFERT: erstelleSchiffGrafik(scene) → { aktualisiere(welt, alpha, dt), nachSchritt(welt) }
// S4: Schildblase (bläuliche Hülle um das Schiff) leuchtet bei jedem Treffer auf, den der Schild abfängt — umso kräftiger,
//     je voller der Schild noch ist. Zerstörte Schiffe werden zum dunklen Wrack (kein Triebwerk, keine Lichter, keine Spur).
//     Neue Runde (welt.runde) → alle Modelle und Spuren neu.
// S6: Türme (Deckturm des Kreuzers, Turm der Fregatte) als kleine Drehtürme mit Rohr an den Orten aus BEWAFFNUNG; sie drehen
//     zu ihrem aktuellen Ziel (Schiff oder Rakete) und bleiben sonst in der letzten Richtung.
// REGEL: liest den Sim-Zustand nur. Modelle entstehen beim ersten Sehen einer Schiffs-id und verschwinden, wenn die id fehlt.
// PLATZHALTER: länglicher Rumpf mit spitzem Bug, Aufbau achtern, drei Triebwerke am Heck. Bewusst schlicht und eigen
//        (keine Anlehnung an fremde Schiffe). Rot = linke Seite, Grün = rechte Seite, damit man die Lage sofort erkennt.

import * as THREE from 'three';
import { TYP, tempoLaengs } from '../sim/schiff.js';
import { lageSchiff, drehungY } from './lage.js';
import { leuchtTextur } from './leuchtbild.js';
import { BEWAFFNUNG, WAFFEN_DATEN } from '../sim/waffen.js';

const SPUR_MAX = 800;          // Punkte der Kielspur
const SPUR_ABSTAND = 15;       // m zwischen zwei Spurpunkten → bis 12 km Spur (ein Vollkreis bei voller Fahrt ≈ 7 km)
const SPUR_FARBE = [0.35, 0.75, 1.0];
const FEIND_TOENUNG = new THREE.Color(1.35, 0.62, 0.55);

const metall = (farbe, rau = 0.55) => new THREE.MeshStandardMaterial({ color: farbe, metalness: 0.55, roughness: rau, flatShading: true });

function leuchtpunkt(farbe, groesse) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map: leuchtTextur(), color: farbe, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  s.scale.set(groesse, groesse, 1);
  return s;
}

function baueModell(typ, typName) {
  const L = typ.laenge, B = typ.breite, H = typ.hoehe;
  const gruppe = new THREE.Group();

  // Rumpf: Umriss von oben (x = Breite, y = Länge, Bug bei +y), hochgezogen
  const umriss = [[-0.40, -0.5], [0.40, -0.5], [0.5, -0.18], [0.47, 0.18], [0.28, 0.37], [0, 0.5], [-0.28, 0.37], [-0.47, 0.18], [-0.5, -0.18]];
  const form = new THREE.Shape();
  form.moveTo(umriss[0][0] * B, umriss[0][1] * L);
  for (const [x, y] of umriss.slice(1)) form.lineTo(x * B, y * L);
  form.closePath();
  const rumpfGeo = new THREE.ExtrudeGeometry(form, { depth: H * 0.55, bevelEnabled: true, bevelThickness: H * 0.2, bevelSize: 7, bevelSegments: 1 });
  rumpfGeo.rotateX(-Math.PI / 2);                       // Umriss-y → −z (Bug vorn), Höhe → +y
  rumpfGeo.translate(0, -H * 0.45, 0);
  gruppe.add(new THREE.Mesh(rumpfGeo, metall(0x857a6c)));

  const kasten = (b, h, l, x, y, z, farbe) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(b, h, l), metall(farbe));
    m.position.set(x, y, z);
    gruppe.add(m);
    return m;
  };
  kasten(B * 0.2, H * 0.35, L * 0.62, 0, H * 0.45, -L * 0.06, 0x6f665a);          // Rückgrat
  kasten(B * 0.5, H * 0.8, L * 0.17, 0, H * 0.6, L * 0.24, 0x6a6156);             // Aufbau achtern
  kasten(B * 0.24, H * 0.9, L * 0.07, 0, H * 1.35, L * 0.25, 0x5e564c);           // Brückenturm
  const bug = kasten(B * 0.12, H * 0.22, L * 0.12, 0, H * 0.32, -L * 0.37, 0xe0d2a8); // helle Bugmarke
  bug.material.emissive = new THREE.Color(0x3a3018);

  // Triebwerke am Heck (+z) mit Glühen
  const gluehen = [];
  for (const x of [-0.27, 0, 0.27]) {
    const duese = new THREE.Mesh(new THREE.CylinderGeometry(B * 0.1, B * 0.12, L * 0.06, 10), metall(0x3a3836, 0.4));
    duese.rotation.x = Math.PI / 2;
    duese.position.set(x * B, 0, L * 0.5 + L * 0.02);
    gruppe.add(duese);
    const g = leuchtpunkt(0x8cc8ff, B * 0.5);
    g.position.set(x * B, 0, L * 0.5 + L * 0.06);
    gruppe.add(g);
    gluehen.push(g);
  }

  // Positionslichter: links rot, rechts grün (Bug zeigt nach −z → links = −x)
  const links = leuchtpunkt(0xff3a2a, 22), rechts = leuchtpunkt(0x3aff6a, 22);
  links.position.set(-B * 0.52, H * 0.2, -L * 0.02);
  rechts.position.set(B * 0.52, H * 0.2, -L * 0.02);
  gruppe.add(links, rechts);

  gruppe.rotation.order = 'YXZ';
  // S4: Schildblase — WARUM eine einfache Hülle: man soll sehen, DASS der Schild fängt, ohne das Schiff zu verdecken
  const blase = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 14), new THREE.MeshBasicMaterial({
    color: 0x6ab8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  }));
  blase.scale.set(B * 1.25, H * 2.2, L * 0.62);
  blase.visible = false;
  gruppe.add(blase);

  // S6: Türme — Sockel + Rohr, Rohr zeigt im Ruhezustand nach vorn (−z)
  const tuerme = [];
  for (const w of BEWAFFNUNG[typName] ?? []) {
    if (!WAFFEN_DATEN[w.art].turm) continue;
    const gross = w.art === 'turm' ? 1.25 : 1; // der Fregatten-Turm ist ihre Hauptwaffe
    const turm = new THREE.Group();
    const sockel = new THREE.Mesh(new THREE.CylinderGeometry(B * 0.16 * gross, B * 0.19 * gross, H * 0.35, 10), metall(0x5b544b));
    const rohr = new THREE.Mesh(new THREE.BoxGeometry(B * 0.05 * gross, B * 0.05 * gross, B * 0.42 * gross), metall(0x3e3a35, 0.4));
    rohr.position.set(0, H * 0.08, -B * 0.24 * gross);
    turm.add(sockel, rohr);
    turm.position.set(0, H * 0.72, -(w.laengs ?? 0) * L);
    gruppe.add(turm);
    tuerme.push({ turm, winkel: 0 });
  }

  return { gruppe, gluehen, lichter: [links, rechts], blase, tuerme, glut: 0, blitz: 0, wrack: false };
}

function machWrack(m) {
  m.wrack = true;
  m.gruppe.traverse((o) => {
    if (o.isMesh && o.material.isMeshStandardMaterial) { o.material.color.multiplyScalar(0.28); o.material.emissive?.setRGB(0, 0, 0); }
  });
  for (const g of [...m.gluehen, ...m.lichter]) g.visible = false;
  m.blase.visible = false;
}

function baueSpur() {
  const pos = new Float32Array(SPUR_MAX * 3), farbe = new Float32Array(SPUR_MAX * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(farbe, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setDrawRange(0, 0);
  const linie = new THREE.Line(geo, new THREE.LineBasicMaterial({
    vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  linie.frustumCulled = false;
  return { linie, pos, farbe, n: 0, lx: 0, lz: 0 };
}

/** Hängt einen Spurpunkt an, sobald das Heck SPUR_ABSTAND weiter ist; der letzte Punkt folgt dem Heck jedes Bild. */
function fuehreSpur(sp, x, y, z) {
  const geo = sp.linie.geometry;
  let neu = false;
  if (sp.n === 0 || Math.hypot(x - sp.lx, z - sp.lz) >= SPUR_ABSTAND) {
    if (sp.n >= SPUR_MAX - 1) { sp.pos.copyWithin(0, 3); sp.n -= 1; }
    sp.pos.set([x, y, z], sp.n * 3);
    sp.n += 1; sp.lx = x; sp.lz = z; neu = true;
  }
  sp.pos.set([x, y, z], sp.n * 3);   // lebender Endpunkt am Heck
  if (neu) {
    for (let i = 0; i <= sp.n; i++) {
      // S2: sanfter ausblenden (Rest 12 %), damit man die ganze abgefahrene Route noch sieht
      const f = (0.12 + 0.88 * ((i + 1) / (sp.n + 1)) ** 1.2) * 0.75;
      sp.farbe.set([SPUR_FARBE[0] * f, SPUR_FARBE[1] * f, SPUR_FARBE[2] * f], i * 3);
    }
    geo.attributes.color.needsUpdate = true;
  }
  geo.attributes.position.needsUpdate = true;
  geo.setDrawRange(0, sp.n + 1);
}

export function erstelleSchiffGrafik(scene) {
  const eintraege = new Map(); // id → { modell, spur }
  let runde = null;

  /** Nach jedem Sim-Schritt: Schildtreffer lassen die Blase aufblitzen. */
  function nachSchritt(welt) {
    for (const t of welt.ereignisse?.treffer ?? []) {
      if (!(t.schild > 0)) continue;
      const e = eintraege.get(t.ziel);
      const s = welt.schiffe.find((x) => x.id === t.ziel);
      if (e && s) e.modell.blitz = Math.min(1.4, e.modell.blitz + 0.5 + 0.6 * (s.schild / (s.schildMax || 1)));
    }
  }

  function aktualisiere(welt, alpha, dt) {
    if (welt.runde !== runde) { // S4: Neustart → alles neu (Spuren, Wracks)
      runde = welt.runde;
      for (const [, e] of eintraege) scene.remove(e.modell.gruppe, e.spur.linie);
      eintraege.clear();
    }
    const gesehen = new Set();
    for (const s of welt.schiffe) {
      gesehen.add(s.id);
      let e = eintraege.get(s.id);
      if (!e) {
        e = { modell: baueModell(TYP(s), s.typ), spur: baueSpur() };
        // S3: fremde Schiffe (Zielschiff, später Gegner) rostrot getönt — WARUM: Freund/Feind auf einen Blick
        if (s.seite !== 'spieler') e.modell.gruppe.traverse((o) => { if (o.isMesh && o.material.isMeshStandardMaterial) o.material.color.multiply(FEIND_TOENUNG); });
        scene.add(e.modell.gruppe, e.spur.linie);
        eintraege.set(s.id, e);
      }
      const t = TYP(s), lage = lageSchiff(s, alpha);
      const g = e.modell.gruppe;
      g.position.set(lage.x, 0, lage.z);
      g.rotation.y = drehungY(lage.kurs);
      // Krängung in der Kurve (nur Optik): Rechtskurve → rechte Seite tiefer
      g.rotation.z = Math.max(-0.14, Math.min(0.14, -s.drehrate * 1.6));

      if (s.zerstoert) { // S4: Wrack treibt aus, leicht geneigt; keine Spur mehr
        if (!e.modell.wrack) machWrack(e.modell);
        g.rotation.z = 0.22; g.rotation.x = 0.06;
        continue;
      }
      const m = e.modell;
      m.blitz = Math.max(0, m.blitz - dt * 1.8);
      m.blase.visible = m.blitz > 0.01;
      m.blase.material.opacity = 0.32 * m.blitz;

      // S6: Türme zum Ziel drehen (weich, damit ein Zielwechsel nicht springt)
      const turmWaffen = (s.waffen ?? []).filter((w) => WAFFEN_DATEN[w.art].turm);
      m.tuerme.forEach((tu, i) => {
        const w = turmWaffen[i];
        const ziel = w && w.ziel != null ? (w.zielRakete ? welt.raketen ?? [] : welt.schiffe).find((x) => x.id === w.ziel) : null;
        if (ziel && !ziel.zerstoert) {
          const soll = Math.atan2(ziel.x - s.x, ziel.y - s.y) - s.kurs;
          let d = soll - tu.winkel; d -= Math.PI * 2 * Math.floor((d + Math.PI) / (Math.PI * 2));
          tu.winkel += d * (1 - Math.exp(-dt * 6));
        }
        tu.turm.rotation.y = -tu.winkel;
      });

      // Triebwerksglühen: folgt der Schubstufe, stärker beim Beschleunigen
      const vMax = t.tempo[t.tempo.length - 1];
      const beschleunigt = t.tempo[s.schubStufe] > tempoLaengs(s) + 0.5;
      const soll = s.schubStufe === 0 ? 0.08 : 0.25 + 0.6 * (t.tempo[s.schubStufe] / vMax) + (beschleunigt ? 0.3 : 0);
      e.modell.glut += (soll - e.modell.glut) * (1 - Math.exp(-dt / 0.6));
      for (const gl of e.modell.gluehen) {
        const gr = t.breite * (0.25 + 0.9 * e.modell.glut);
        gl.scale.set(gr, gr, 1);
        gl.material.opacity = Math.min(1, 0.3 + e.modell.glut);
      }

      // Kielspur ab dem Heck
      const hx = lage.x - Math.sin(lage.kurs) * t.laenge * 0.5;
      const hz = lage.z + Math.cos(lage.kurs) * t.laenge * 0.5;
      fuehreSpur(e.spur, hx, -4, hz);
    }
    for (const [id, e] of eintraege) {
      if (gesehen.has(id)) continue;
      scene.remove(e.modell.gruppe, e.spur.linie);
      eintraege.delete(id);
    }
  }

  return { aktualisiere, nachSchritt };
}
