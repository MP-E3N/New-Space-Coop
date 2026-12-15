// übernommen aus Schwarmfront src/grafik/waffen/flakgrafik.js (Kopie vom 2026-12-14, GEKÜRZT — Nutzer-Entscheidung S3).
// Übernommen (Werte und Rechenwege wie im Original): Effekt-Vorräte als Billboards (quadGeometrie/effektNetz), Leuchtspur,
//   Mündungsblitz + Flammenzunge (FLAMME/muendungsFeuer), Detonationskern mit Kern-Budget, Glutballen-Rauch (BALLEN,
//   Tiefensortierung), Funkenstaub (FUNKEN/funkenBuendel), Einschlag (EINSCHLAG), Abschuss-Explosion (explosion), puff.
// Weggelassen: Flak-Türme und Rückstoß, Füll-Flak, Gatling, Zerleger, Schrot, Blase, Rauchschweif-Band, Granatenkörper,
//   Rumpf-Licht, Regler-Tabelle (die Regler stehen fest auf ihren Schwarmfront-Standardwerten, siehe R unten).
// Angepasst an Flottenbund: liest welt.geschosse / welt.ereignisse (src/sim/waffen.js) statt Schwarmfronts flak-Objekt;
//   Sim ist flach (x Osten, y Norden) → Three (x, HOEHE, −y); MASSSTAB vergrößert alle Effekte, weil die Kamera hier
//   meist 1–4 km weit weg ist (Schwarmfront: einige hundert Meter); zufall() und SONNE als Kopie/eigener Wert.
// LIEFERT: erstelleFlakGrafik(scene, camera) → { nachSchritt(welt), aktualisiere(welt, alpha, dt), explosion(pos, groesse), puff(pos, groesse), zaehler }
// S6 (Flottenbund): Raketenstart = Glutblitz + Startrauch am Deck, abgefangene Rakete = puff, Leuchtspur-Länge je Waffenart
//   (Türme kürzer als die Breitseite).
// REGEL: liest den Sim-Zustand nur. nachSchritt() nach JEDEM Sim-Schritt (übernimmt Schüsse/Treffer), aktualisiere() einmal
//        pro Bild. Vorräte fester Größe, keine neuen Objekte pro Bild. Keine Lichter (alles additiv/selbstleuchtend).
import * as THREE from 'three';
import { uPixel, spurMaterial, gluehMaterial, rauchMaterial } from './shader.js';
import { WAFFEN_DATEN } from '../../sim/waffen.js';

/** Zufall mit festem Startwert — Kopie von Schwarmfront src/grafik/zufall.js (zufall). Nur Grafik, nie in der Sim. */
function zufall(start = 1) {
  let s = start >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- Flottenbund-Anpassung ----------
const HOEHE = 12;          // m über der Kartenebene: Deckshöhe, in der Geschosse fliegen
const MASSSTAB = 2.5;      // × Effektgröße — WARUM: Schiffe sind 320 m lang, die Kamera steht 1–4 km weg
// WARUM so groß (Bildprüfung S3): mit 70 m / 1,6 m waren die Spuren aus 2 km kaum zu sehen
const SPUR = { breitseite: { laenge: 140, breite: 3.5, hell: 7, minPx: 2.5 }, bug: { laenge: 220, breite: 6, hell: 9, minPx: 3.5 } };
const SONNE = new THREE.Vector3(-0.55, 0.75, 0.35).normalize(); // = Richtung der Sonne in szene.js
// Regler auf den Schwarmfront-Standardwerten (GRAFIK_REGLER.standard, R14/T1 + R40)
const R = { lebenFaktor: 0.4, explosionDauer: 3, explosionHell: 2.35, rauchDeckkraft: 0.1, rauchGroesse: 0.55, zusatzAnzahl: 6,
  zusatzWeite: 1.05, ballenDeckkraft: 0.75, glutDauer: 0.45, klumpen: 1, funken: 1, lichthof: 1 };

// ---------- aus dem Original (Werte unverändert, Vorräte kleiner) ----------
const MAX_SPUR = 512, MAX_GLUEH = 1536, MAX_RAUCH = 1536;
const MAX_FUNKEN = 4096, FUNKEN_SUCHE = 16, FUNKEN_DROSSEL = 0.75;
const FUNKEN = { je: 36, v: [80, 320], leben: [0.3, 0.9], glimmAnteil: 0.15, glimmV: [4, 20], glimmLeben: [0.9, 1.8],
  blur: 0.06, laenge: [3, 12], hell: 15, glimmHell: 3.5, bremse: 0.8, fuell: 1.5, zusatz: 2.5, breite: 0.45 };
const BALLEN = { kernAnteil: 0.32, kernKraft: 0.55, kernDauer: 0.5, zusatzGlut: 0.7, deckAb: 0.5, deckBis: 1.5, glutKraft: 5, groesse: 1.9, leben: 1.3 };
const NAH_MIN = 15, NAH_VOLL = 80, BLITZ_PX = 18, KERN_PX = 300;
const WOLKE_R = 42, WOLKE_DECKKRAFT = 0.7;
const FLAMME = {
  schwer: { glieder: 6, abstand: 3.2, start: 2.5, groesse: 8.5, schrumpf: 0.13, dauer: 0.16, kraft: 2.6, tempo: 55, takt: 0.014,
    ball: { r0: 3, rMax: 11, dauer: 1.4, tempo: 22, deckkraft: 0.5, jung: 0.95, kuehl: 0.22 }, funken: 0, kegel: 0 },
  flak: { glieder: 3, abstand: 1.6, start: 1.2, groesse: 3.4, schrumpf: 0.2, dauer: 0.07, kraft: 1.6, tempo: 30, takt: 0.01,
    ball: null, funken: 0, kegel: 0 },
};
const SCHWER = { blitzM: 6, blitzS: 0.09, rauchM: 6, rauchS: 0.8, rauchDeckkraft: 0.35 };
const BLITZ_M = 2.5, BLITZ_S = 0.05, MRAUCH_M = 2.5, MRAUCH_S = 0.3, MRAUCH_DECKKRAFT = 0.3;
const EINSCHLAG = { kern: 26, kernS: 0.35, kraft: 2.2, funken: 14, funkenM: 3, funkenS: 0.6, funkenV: 120, nach: 14, nachS: 0.7, wolkeR: 22, wolkeS: 2.2 };
const ZUSATZ = { anzahl: 4, versatz: [20, 30, 120], versatzJeStreu: 0.25, verzoegerung: [0.06, 0.12, 0.18, 0.26], verzoegerungStreu: 0.05,
  kern: [4, 6], kernDauer: 0.12, kernKraft: 0.3, glut: 0.25, wolke: [0.5, 0.65], leben: 2.0 };
const KERN_DAUER = 0.22, KERN_BUDGET = 28, KERN_BUDGET_PX = 60;
const HAUPT_LEBEN = 2.8;
const klemme = (w, a, b) => (w < a ? a : w > b ? b : w);
const ZWEI_PI = Math.PI * 2;

/** Billboard-Quad (x, y ∈ −1..1) als InstancedBufferGeometry mit den genannten Instanz-Attributen. */
function quadGeometrie(attribute, max, spur = false) {
  const g = new THREE.InstancedBufferGeometry();
  const p = spur ? [-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0] : [-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0];
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex([0, 1, 2, 2, 1, 3]);
  const puffer = {};
  for (const [name, n] of Object.entries(attribute)) {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n);
    a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute(name, a); puffer[name] = a;
  }
  g.instanceCount = 0;
  return { g, puffer };
}
function effektNetz(scene, geo, mat, name, reihe) {
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false; m.renderOrder = reihe; m.name = name;
  scene.add(m);
  return m;
}

export function erstelleFlakGrafik(scene, camera) {
  const rnd = zufall(4711), rndS = zufall(5150), rndM = zufall(7717);
  const skala = MASSSTAB; // im Original: Explosionsgröße (FLAK_GROESSE); hier fest

  /** Flammenzunge + Feuerball an der Mündung (p = Mündung, r = Richtung, v = Schiffstempo) — Original R49d. */
  function muendungsFeuer(F_, p, r, vx, vy, vz) {
    const fg = MASSSTAB;
    for (let j = 0; j < F_.glieder; j++) {
      const d = (F_.start + j * F_.abstand) * fg, g = F_.groesse * Math.max(0.25, 1 - j * F_.schrumpf) * (0.85 + 0.3 * rndM()) * fg;
      neuesGluehen(p.x + r.x * d, p.y + r.y * d, p.z + r.z * d, g, F_.dauer * (1 + j * 0.15), F_.kraft * (1 - j * 0.08), 0, j * F_.takt,
        vx + r.x * F_.tempo, vy + r.y * F_.tempo, vz + r.z * F_.tempo);
    }
    const B = F_.ball;
    if (B) {
      const d = (F_.start + 2) * fg;
      setzeWolke(freierPlatz(W, MAX_RAUCH), rndM, p.x + r.x * d, p.y + r.y * d, p.z + r.z * d, B.r0 * fg, B.rMax * fg, B.dauer,
        vx + r.x * B.tempo, vy + r.y * B.tempo, vz + r.z * B.tempo, 1, B.deckkraft, 0, true, B.jung, B.kuehl);
    }
  }

  // ---------- Effekt-Vorräte ----------
  const spur = quadGeometrie({ aKopf: 3, aSchweif: 3, aHell: 1 }, MAX_SPUR, true);
  const spurSchwer = quadGeometrie({ aKopf: 3, aSchweif: 3, aHell: 1 }, 64, true);
  const glueh = quadGeometrie({ aPos: 3, aGroesse: 1, aFarbe: 3 }, MAX_GLUEH);
  const rauch = quadGeometrie({ aPos: 3, aRadius: 1, aAlpha: 1, aGlut: 1, aSaat: 1 }, MAX_RAUCH);
  const funk = quadGeometrie({ aKopf: 3, aSchweif: 3, aHell: 1 }, MAX_FUNKEN, true);
  const gluehListe = Object.values(glueh.puffer), rauchListe = Object.values(rauch.puffer), funkListe = Object.values(funk.puffer);
  const rauchMat = rauchMaterial({ blumenkohl: true });
  rauchMat.uniforms.uGlutKraft.value = BALLEN.glutKraft;
  rauchMat.uniforms.uKlumpen.value = R.klumpen;
  const gluehMat = gluehMaterial({ hof: true, minPx: 1.5 });
  gluehMat.uniforms.uHof.value = R.lichthof;
  // Reihenfolge: Rauch (sortiert) → Glühen/Funken → Spur (additiv darüber)
  effektNetz(scene, rauch.g, rauchMat, 'flak-rauch', 10);
  effektNetz(scene, glueh.g, gluehMat, 'flak-gluehen', 11);
  effektNetz(scene, funk.g, spurMaterial({ breite: FUNKEN.breite * MASSSTAB, farbeRand: [1.0, 0.62, 0.25], farbeKern: [1.0, 0.95, 0.8] }), 'flak-funken', 11);
  effektNetz(scene, spur.g, spurMaterial({ breite: SPUR.breitseite.breite, minPx: SPUR.breitseite.minPx }), 'flak-spur', 12);
  effektNetz(scene, spurSchwer.g, spurMaterial({ breite: SPUR.bug.breite, minPx: SPUR.bug.minPx, farbeRand: [1.0, 0.75, 0.3], farbeKern: [1.0, 0.97, 0.85] }), 'flak-spur-schwer', 12);

  // Glühen: art 0 = Mündungsblitz, 1 = Detonationskern (Kern-Budget), 2 = Einschlag/Abschuss (ohne Budget)
  const G = { pos: new Float32Array(MAX_GLUEH * 3), vel: new Float32Array(MAX_GLUEH * 3), alter: new Float32Array(MAX_GLUEH).fill(99), dauer: new Float32Array(MAX_GLUEH).fill(1),
    groesse: new Float32Array(MAX_GLUEH), kraft: new Float32Array(MAX_GLUEH), art: new Uint8Array(MAX_GLUEH), zeiger: 0 };
  const W = { pos: new Float32Array(MAX_RAUCH * 3), vel: new Float32Array(MAX_RAUCH * 3), alter: new Float32Array(MAX_RAUCH).fill(99),
    dauer: new Float32Array(MAX_RAUCH).fill(1), r0: new Float32Array(MAX_RAUCH), rMax: new Float32Array(MAX_RAUCH),
    saat: new Float32Array(MAX_RAUCH), glut: new Float32Array(MAX_RAUCH), deckkraft: new Float32Array(MAX_RAUCH), zeiger: 0,
    jung: new Float32Array(MAX_RAUCH), kuehl: new Float32Array(MAX_RAUCH).fill(0.4), skala: new Float32Array(MAX_RAUCH).fill(1) };
  const F = { pos: new Float32Array(MAX_FUNKEN * 3), vel: new Float32Array(MAX_FUNKEN * 3), alter: new Float32Array(MAX_FUNKEN).fill(99),
    dauer: new Float32Array(MAX_FUNKEN).fill(1), hell: new Float32Array(MAX_FUNKEN), saat: new Float32Array(MAX_FUNKEN), glimm: new Uint8Array(MAX_FUNKEN), zeiger: 0 };
  let funkenKonto = 0;
  const zaehler = { spuren: 0, gluehen: 0, wolken: 0, funken: 0, ueberschrieben: 0, funkenVerdraengt: 0, treffer: 0 };

  function freierPlatz(V, max) {
    for (let n = 0; n < max; n++) {
      const i = (V.zeiger + n) % max;
      if (V.alter[i] >= V.dauer[i]) { V.zeiger = (i + 1) % max; return i; }
    }
    const i = V.zeiger; V.zeiger = (i + 1) % max; zaehler.ueberschrieben++;
    return i;
  }
  function neuesGluehen(x, y, z, groesse, dauer, kraft, art, verzoegerung = 0, vx = 0, vy = 0, vz = 0) {
    const i = freierPlatz(G, MAX_GLUEH);
    G.pos[i * 3] = x; G.pos[i * 3 + 1] = y; G.pos[i * 3 + 2] = z;
    G.vel[i * 3] = vx; G.vel[i * 3 + 1] = vy; G.vel[i * 3 + 2] = vz;
    G.alter[i] = -verzoegerung; G.dauer[i] = dauer; G.groesse[i] = groesse; G.kraft[i] = kraft; G.art[i] = art;
  }
  function neueWolke(x, y, z, r0, rMax, dauer, vx = 0, vy = 0, vz = 0, glut = 1, deckkraft = WOLKE_DECKKRAFT, verzoegerung = 0, groesseStreuen = true, jung = deckkraft, kuehl = 0.4, sk = 1) {
    setzeWolke(freierPlatz(W, MAX_RAUCH), rnd, x, y, z, r0, rMax, dauer, vx, vy, vz, glut, deckkraft, verzoegerung, groesseStreuen, jung, kuehl, sk);
  }
  function setzeWolke(i, rnd_, x, y, z, r0, rMax, dauer, vx, vy, vz, glut, deckkraft, verzoegerung, groesseStreuen, jung = deckkraft, kuehl = 0.4, sk = 1) {
    W.jung[i] = jung; W.kuehl[i] = kuehl; W.skala[i] = sk;
    W.pos[i * 3] = x; W.pos[i * 3 + 1] = y; W.pos[i * 3 + 2] = z;
    W.vel[i * 3] = vx + (rnd_() - 0.5) * 3; W.vel[i * 3 + 1] = vy + (rnd_() - 0.5) * 3; W.vel[i * 3 + 2] = vz + (rnd_() - 0.5) * 3;
    W.alter[i] = -verzoegerung; W.dauer[i] = dauer; W.r0[i] = r0; W.saat[i] = rnd_(); W.glut[i] = glut; W.deckkraft[i] = deckkraft;
    W.rMax[i] = groesseStreuen ? rMax * (0.6 + rnd_() * 0.7) : rMax;
  }
  function funkenBuendel(x, y, z, anzahl, rx = 0, ry = 0, rz = 0, kegel = 0, verz = 0, bx = 0, by = 0, bz = 0, nurGlimm = false, weg = 1) {
    funkenKonto += zaehler.funken > FUNKEN_DROSSEL * MAX_FUNKEN ? anzahl * 0.5 : anzahl;
    const n = Math.floor(funkenKonto); funkenKonto -= n;
    const tk = Math.tan(kegel);
    for (let m = 0; m < n; m++) {
      let i = F.zeiger;
      for (let s = 0; s < FUNKEN_SUCHE && F.alter[i] < F.dauer[i]; s++) i = (i + 1) % MAX_FUNKEN;
      F.zeiger = (i + 1) % MAX_FUNKEN;
      if (F.alter[i] < F.dauer[i]) zaehler.funkenVerdraengt++;
      const glimm = nurGlimm || rndS() < FUNKEN.glimmAnteil;
      const cz = 2 * rndS() - 1, phi = ZWEI_PI * rndS(), sz = Math.sqrt(1 - cz * cz);
      let dx = sz * Math.cos(phi), dy = sz * Math.sin(phi), dz = cz;
      if (kegel > 0) {
        const t = tk * Math.sqrt(rndS());
        dx = rx + dx * t; dy = ry + dy * t; dz = rz + dz * t;
        const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
      }
      const V = glimm ? FUNKEN.glimmV : FUNKEN.v, v = (V[0] + rndS() * (V[1] - V[0])) * weg;
      const L = glimm ? FUNKEN.glimmLeben : FUNKEN.leben;
      const j = i * 3;
      F.pos[j] = x; F.pos[j + 1] = y; F.pos[j + 2] = z;
      F.vel[j] = bx + dx * v; F.vel[j + 1] = by + dy * v; F.vel[j + 2] = bz + dz * v;
      F.alter[i] = -verz; F.dauer[i] = L[0] + rndS() * (L[1] - L[0]);
      F.hell[i] = glimm ? FUNKEN.glimmHell : FUNKEN.hell * (0.6 + 0.4 * rndS());
      F.glimm[i] = glimm ? 1 : 0; F.saat[i] = rndS() * ZWEI_PI;
    }
  }
  function zusatzExplosionen(p, streu, leben, dauer, deck, gr, hell = 1, kernGr = 1, anzahl = Math.round(R.zusatzAnzahl), jung = deck, kuehl = 0.4, fn = 0) {
    const Z = ZUSATZ, weite = R.zusatzWeite;
    const vMax = Math.min(Z.versatz[2], Math.max(Z.versatz[1], Z.versatz[1] + Z.versatzJeStreu * streu));
    for (let k = 0; k < anzahl; k++) {
      const cz = 2 * rnd() - 1, phi = ZWEI_PI * rnd(), sz = Math.sqrt(1 - cz * cz);
      const r = (Z.versatz[0] + rnd() * (vMax - Z.versatz[0])) * weite * skala;
      const x = p.x + r * sz * Math.cos(phi), y = p.y + r * sz * Math.sin(phi), z = p.z + r * cz;
      const nv = Z.verzoegerung.length, warte = Z.verzoegerung[k % nv] + 0.04 * Math.floor(k / nv) + rnd() * Z.verzoegerungStreu;
      neuesGluehen(x, y, z, (Z.kern[0] + rnd() * (Z.kern[1] - Z.kern[0])) * kernGr * skala, Z.kernDauer * dauer, Z.kernKraft * hell, 1, warte);
      neueWolke(x, y, z, 3, WOLKE_R * gr * (Z.wolke[0] + rnd() * (Z.wolke[1] - Z.wolke[0])), Z.leben * leben, 0, 0, 0, BALLEN.zusatzGlut, deck, warte, false, jung, kuehl, skala);
      if (fn > 0) funkenBuendel(x, y, z, FUNKEN.zusatz * fn, 0, 0, 0, 0, warte, 0, 0, 0, false, skala);
    }
  }

  /** Große Detonation (Original: Drohnen-Abschuss; S4: Schiff zerstört). pos in Three-Koordinaten. */
  function explosion(pos, groesse = 1) {
    const g = groesse;
    neuesGluehen(pos.x, pos.y, pos.z, 34 * g, 0.55, 1.6, 2);
    for (let k = 0; k < 3; k++) neuesGluehen(pos.x + (rnd() - 0.5) * 14 * g, pos.y + (rnd() - 0.5) * 14 * g, pos.z + (rnd() - 0.5) * 14 * g, 14 * g, 0.4 + rnd() * 0.3, 1, 2);
    for (let k = 0; k < 7; k++) {
      const vx = rnd() - 0.5, vy = rnd() - 0.5, vz = rnd() - 0.5, l = Math.hypot(vx, vy, vz) || 1, v = (10 + rnd() * 12) * g;
      neueWolke(pos.x + vx / l * 5 * g, pos.y + vy / l * 5 * g, pos.z + vz / l * 5 * g, 8 * g, 46 * g, 4 + rnd() * 1.5, vx / l * v, vy / l * v, vz / l * v);
    }
    funkenBuendel(pos.x, pos.y, pos.z, 30 * g * R.funken);
  }

  /** Kleine Detonation (Kern + Wolke + Funken), z. B. Geschoss am Ende seiner Reichweite. */
  const rndP = zufall(7331);
  function puff(pos, groesse = 1) {
    const g = groesse, hell = R.explosionHell, deck = R.rauchDeckkraft;
    neuesGluehen(pos.x, pos.y, pos.z, 6 * g * (0.8 + 0.2 * hell) * skala, 0.14 * R.explosionDauer, hell * 0.8, 1);
    setzeWolke(freierPlatz(W, MAX_RAUCH), rndP, pos.x, pos.y, pos.z, 1.5 * g, 24 * g * R.rauchGroesse, 3.5 * R.lebenFaktor, 0, 0, 0, 0.8, deck * 0.8, 0, true,
      R.ballenDeckkraft * 0.8, R.glutDauer, skala);
    funkenBuendel(pos.x, pos.y, pos.z, 6 * g * R.funken, 0, 0, 0, 0, 0, 0, 0, 0, false, skala);
  }

  /** Granaten-Detonation wie die Flak im Original (Kern + Glutballen + Funken + Zusatz-Explosionen). */
  function detonation(p, gewicht = 1) {
    const leben = R.lebenFaktor * BALLEN.leben, dauer = R.explosionDauer, deck = R.rauchDeckkraft, gr = R.rauchGroesse * BALLEN.groesse, hell = R.explosionHell * BALLEN.kernKraft;
    const kernGr = (0.8 + 0.2 * hell) * BALLEN.kernAnteil, jung = R.ballenDeckkraft, kuehl = R.glutDauer, fn = R.funken;
    neuesGluehen(p.x, p.y, p.z, 11 * kernGr * gewicht * skala, KERN_DAUER * dauer * BALLEN.kernDauer, hell, 1);
    neueWolke(p.x, p.y, p.z, 6, WOLKE_R * gr * gewicht, HAUPT_LEBEN * leben, 0, 0, 0, 1, deck, 0, true, jung, kuehl, skala);
    funkenBuendel(p.x, p.y, p.z, FUNKEN.je * gewicht * fn, 0, 0, 0, 0, 0, 0, 0, 0, false, skala);
    zusatzExplosionen(p, 0, leben, dauer, deck, gr, hell, kernGr, Math.round(R.zusatzAnzahl * Math.min(1, gewicht)), jung, kuehl, fn);
  }

  /** Nach JEDEM Sim-Schritt: Ereignisse des Schritts in die Effekt-Vorräte übernehmen. */
  const P = new THREE.Vector3(), RI = new THREE.Vector3();
  function nachSchritt(welt) {
    const e = welt.ereignisse;
    if (!e) return;
    for (const s of e.schuesse) {
      P.set(s.x, HOEHE, -s.y); RI.set(Math.sin(s.richtung), 0, -Math.cos(s.richtung));
      const vx = s.vx, vz = -s.vy;
      if (s.schwer) { // Bugwaffe = Hauptbatterie des Originals: großer Blitz + Flammenzunge + Feuerball + Rauch
        neuesGluehen(P.x + RI.x * 3 * MASSSTAB, P.y, P.z + RI.z * 3 * MASSSTAB, SCHWER.blitzM * MASSSTAB, SCHWER.blitzS, 1.4, 0, 0, vx, 0, vz);
        muendungsFeuer(FLAMME.schwer, P, RI, vx, 0, vz);
        neueWolke(P.x + RI.x * 4 * MASSSTAB, P.y, P.z + RI.z * 4 * MASSSTAB, 1.5 * MASSSTAB, SCHWER.rauchM * MASSSTAB, SCHWER.rauchS,
          RI.x * 12 + vx, 0, RI.z * 12 + vz, 0.3, SCHWER.rauchDeckkraft);
      } else { // Breitseiten-Rohr = Flak-Schuss des Originals: Blitz + kurze Flammenzunge + Mündungsrauch (jeder Schuss)
        neuesGluehen(P.x + RI.x * 1.2 * MASSSTAB, P.y, P.z + RI.z * 1.2 * MASSSTAB, BLITZ_M * MASSSTAB, BLITZ_S * 1.6, 1, 0, 0, vx, 0, vz);
        muendungsFeuer(FLAMME.flak, P, RI, vx, 0, vz);
        neueWolke(P.x + RI.x * 2 * MASSSTAB, P.y, P.z + RI.z * 2 * MASSSTAB, 0.8 * MASSSTAB, MRAUCH_M * MASSSTAB * 1.5, MRAUCH_S * 3,
          RI.x * 6 + vx, 0, RI.z * 6 + vz, 0, MRAUCH_DECKKRAFT);
      }
    }
    for (const t of e.treffer) { // Einschlag (Original R44) + Detonation am Rumpf
      zaehler.treffer++;
      const q = P.set(t.x, HOEHE, -t.y), rx = t.rx, rz = -t.ry, k = t.schwer ? 1.6 : 1;
      neuesGluehen(q.x, q.y, q.z, EINSCHLAG.kern * MASSSTAB * k, EINSCHLAG.kernS * 1.5, EINSCHLAG.kraft, 2);
      for (let f = 0; f < EINSCHLAG.funken; f++) {
        const V = EINSCHLAG.funkenV;
        neuesGluehen(q.x, q.y, q.z, EINSCHLAG.funkenM * MASSSTAB, EINSCHLAG.funkenS * (0.6 + 0.6 * rnd()), 1, 0, 0,
          (-rx + rnd() - 0.5) * V, (rnd() - 0.3) * V, (-rz + rnd() - 0.5) * V);
      }
      neuesGluehen(q.x, q.y, q.z, EINSCHLAG.nach * MASSSTAB * k, EINSCHLAG.nachS, 1.2, 2, 0.1);
      neueWolke(q.x, q.y, q.z, 4 * MASSSTAB, EINSCHLAG.wolkeR * MASSSTAB * k, EINSCHLAG.wolkeS, -rx * 8, 4, -rz * 8, 1, 0.45);
      funkenBuendel(q.x, q.y, q.z, FUNKEN.je * k, -rx, 0.3, -rz, 0.9, 0, 0, 0, 0, false, MASSSTAB * 0.6);
      if (t.schwer) detonation(q, 0.8);
    }
    for (const v of e.verpufft) puff(P.set(v.x, HOEHE, -v.y), v.schwer ? 1.4 : 0.8); // Zerleger am Ende der Reichweite
    for (const a of e.abgefangen ?? []) puff(P.set(a.x, HOEHE, -a.y), 1.6); // S6: Rakete vom Turm getroffen
    for (const s of e.raketenStarts ?? []) { // S6: Start vom Deck — kurzer Blitz und eine Rauchwolke, die stehen bleibt
      neuesGluehen(s.x, HOEHE + 10, -s.y, 7 * MASSSTAB, 0.18, 1.4, 0);
      neueWolke(s.x, HOEHE + 10, -s.y, 3 * MASSSTAB, 14 * MASSSTAB, 2.2, 0, 6, 0, 0.6, 0.35);
    }
  }

  const kamPos = new THREE.Vector3(), kamDir = new THREE.Vector3();
  const tiefe = new Float32Array(MAX_RAUCH), reihe = [];
  let kernKraftVorher = 0;
  const hintenZuerst = (p, q) => tiefe[q] - tiefe[p];
  const leben = Object.fromEntries(Object.entries(WAFFEN_DATEN).map(([k, D]) => [k, (D.reichweite * 1.1) / D.tempo])); // S6: je Art

  /** Einmal pro Bild: Leuchtspuren aus welt.geschosse (interpoliert), Effekte altern lassen. */
  function aktualisiere(welt, alpha, dt) {
    camera.updateMatrixWorld();
    camera.getWorldPosition(kamPos); camera.getWorldDirection(kamDir);
    const hoehe = (globalThis.innerHeight || 1080);
    uPixel.value = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / hoehe;
    rauchMat.uniforms.uSonne.value.copy(SONNE).transformDirection(camera.matrixWorldInverse);

    // Leuchtspur: Kopf interpoliert, Schweif entgegen der Flugrichtung (relativ zum Schützen gerechnet wäre genauer,
    // ist aber bei 750–1100 m/s gegen ≤ 90 m/s Schiffstempo kaum zu sehen)
    let n = 0, ns = 0;
    const K = spur.puffer.aKopf.array, S = spur.puffer.aSchweif.array, H = spur.puffer.aHell.array;
    const KS = spurSchwer.puffer.aKopf.array, SS = spurSchwer.puffer.aSchweif.array, HS = spurSchwer.puffer.aHell.array;
    for (const g of welt.geschosse ?? []) {
      const A = g.schwer ? SPUR.bug : SPUR.breitseite;
      const v = Math.hypot(g.vx, g.vy) || 1;
      const strecke = Math.max(0, (leben[g.art] ?? leben.breitseite) - g.rest + alpha / 30) * v;
      const l = Math.min(A.laenge, strecke) / v;
      const x = g.vorX + (g.x - g.vorX) * alpha, z = -(g.vorY + (g.y - g.vorY) * alpha);
      if (g.schwer) { if (ns >= 64) continue;
        KS[ns * 3] = x; KS[ns * 3 + 1] = HOEHE; KS[ns * 3 + 2] = z;
        SS[ns * 3] = x - g.vx * l; SS[ns * 3 + 1] = HOEHE; SS[ns * 3 + 2] = z + g.vy * l; HS[ns] = A.hell; ns++;
      } else { if (n >= MAX_SPUR) continue;
        K[n * 3] = x; K[n * 3 + 1] = HOEHE; K[n * 3 + 2] = z;
        S[n * 3] = x - g.vx * l; S[n * 3 + 1] = HOEHE; S[n * 3 + 2] = z + g.vy * l; H[n] = A.hell; n++;
      }
    }
    spur.g.instanceCount = zaehler.spuren = n;
    spurSchwer.g.instanceCount = ns;
    for (const a of Object.values(spur.puffer)) a.needsUpdate = true;
    for (const a of Object.values(spurSchwer.puffer)) a.needsUpdate = true;

    // Glühen altern lassen (Original)
    const GP = glueh.puffer.aPos.array, GG = glueh.puffer.aGroesse.array, GF = glueh.puffer.aFarbe.array;
    n = 0;
    const kb = KERN_BUDGET * R.explosionHell;
    const budget = kernKraftVorher > kb ? kb / kernKraftVorher : 1;
    kernKraftVorher = 0;
    for (let i = 0; i < MAX_GLUEH; i++) {
      const a = (G.alter[i] += dt), u = a / G.dauer[i];
      if (a < 0 || u >= 1) continue;
      const ij = i * 3;
      G.pos[ij] += G.vel[ij] * dt; G.pos[ij + 1] += G.vel[ij + 1] * dt; G.pos[ij + 2] += G.vel[ij + 2] * dt;
      let k, gr;
      if (G.art[i] === 0) { k = 1 - u; gr = G.groesse[i] * (0.7 + 0.3 * u); }
      else {
        k = a < 0.05 ? 30 / 18 : Math.max(0, 1 - (a - 0.05) / (G.dauer[i] - 0.05)) ** 2;
        gr = G.groesse[i] * (0.35 + 0.65 * Math.sqrt(Math.min(1, a / 0.12)));
      }
      k *= G.kraft[i];
      GP[n * 3] = G.pos[ij]; GP[n * 3 + 1] = G.pos[ij + 1]; GP[n * 3 + 2] = G.pos[ij + 2];
      const ex = G.pos[ij] - kamPos.x, ey = G.pos[ij + 1] - kamPos.y, ez = G.pos[ij + 2] - kamPos.z;
      const d = Math.max(1, Math.hypot(ex, ey, ez));
      if (G.art[i] === 1) { kernKraftVorher += G.kraft[i] * klemme(gr / (uPixel.value * d) / KERN_BUDGET_PX, 0.1, 1); k *= budget; }
      gr = Math.min(gr, (G.art[i] === 0 ? BLITZ_PX : KERN_PX) * uPixel.value * d);
      const t = Math.min(1, Math.max(0, (d - NAH_MIN) / (NAH_VOLL - NAH_MIN)));
      k *= 0.12 + 0.88 * t * t * (3 - 2 * t);
      GG[n] = gr;
      if (G.art[i] === 0) { GF[n * 3] = 7 * k; GF[n * 3 + 1] = 2.4 * k; GF[n * 3 + 2] = 0.5 * k; }
      else { GF[n * 3] = 18 * k; GF[n * 3 + 1] = 9 * k; GF[n * 3 + 2] = 3.5 * k; }
      n++;
    }
    glueh.g.instanceCount = zaehler.gluehen = n;
    for (const a of gluehListe) a.needsUpdate = true;

    // Rauch altern, treiben, nach Tiefe sortieren (Original)
    reihe.length = 0;
    for (let i = 0; i < MAX_RAUCH; i++) {
      const a = (W.alter[i] += dt);
      if (a < 0 || a >= W.dauer[i]) continue;
      const j = i * 3, bremse = Math.exp(-dt * 0.8);
      W.pos[j] += W.vel[j] * dt; W.pos[j + 1] += W.vel[j + 1] * dt; W.pos[j + 2] += W.vel[j + 2] * dt;
      W.vel[j] *= bremse; W.vel[j + 1] *= bremse; W.vel[j + 2] *= bremse;
      tiefe[i] = (W.pos[j] - kamPos.x) * kamDir.x + (W.pos[j + 1] - kamPos.y) * kamDir.y + (W.pos[j + 2] - kamPos.z) * kamDir.z;
      if (tiefe[i] > -40) reihe.push(i);
    }
    reihe.sort(hintenZuerst);
    const RP = rauch.puffer.aPos.array, RR = rauch.puffer.aRadius.array, RA = rauch.puffer.aAlpha.array,
      RG = rauch.puffer.aGlut.array, RS = rauch.puffer.aSaat.array;
    for (n = 0; n < reihe.length; n++) {
      const i = reihe[n], a = W.alter[i], u = a / W.dauer[i];
      RP[n * 3] = W.pos[i * 3]; RP[n * 3 + 1] = W.pos[i * 3 + 1]; RP[n * 3 + 2] = W.pos[i * 3 + 2];
      RR[n] = (W.r0[i] + (W.rMax[i] - W.r0[i]) * (1 - Math.exp(-a / 0.13)) + a * 1.5) * W.skala[i];
      const kuehl = W.kuehl[i], jw = W.jung[i], aw = W.deckkraft[i];
      let deckNun = aw;
      if (jw !== aw) { const s = klemme((a - BALLEN.deckAb * kuehl) / ((BALLEN.deckBis - BALLEN.deckAb) * kuehl), 0, 1); deckNun = jw + (aw - jw) * s * s * (3 - 2 * s); }
      RA[n] = Math.min(1, a / 0.05) * deckNun * (1 - u) ** 1.4;
      RG[n] = a < kuehl ? W.glut[i] * (1 - (a / kuehl) * (a / kuehl)) : 0;
      RS[n] = W.saat[i];
    }
    rauch.g.instanceCount = zaehler.wolken = n;
    for (const a of rauchListe) a.needsUpdate = true;

    // Funkenstaub (Original R40)
    const FK = funk.puffer.aKopf.array, FS = funk.puffer.aSchweif.array, FH = funk.puffer.aHell.array;
    const bremseF = Math.exp(-dt * FUNKEN.bremse);
    n = 0;
    for (let i = 0; i < MAX_FUNKEN; i++) {
      const a = (F.alter[i] += dt);
      if (a < 0 || a >= F.dauer[i]) continue;
      const j = i * 3;
      F.pos[j] += F.vel[j] * dt; F.pos[j + 1] += F.vel[j + 1] * dt; F.pos[j + 2] += F.vel[j + 2] * dt;
      F.vel[j] *= bremseF; F.vel[j + 1] *= bremseF; F.vel[j + 2] *= bremseF;
      const u = a / F.dauer[i];
      let h = F.hell[i] * (1 - u) ** 1.5 * Math.min(1, a / 0.03);
      if (F.glimm[i]) h *= 0.55 + 0.45 * Math.sin(a * 23 + F.saat[i]);
      let ux = F.vel[j], uy = F.vel[j + 1], uz = F.vel[j + 2];
      let ul = Math.hypot(ux, uy, uz);
      if (ul < 1e-6) { ux = 0; uy = 1; uz = 0; ul = 1; }
      const L = klemme(ul * FUNKEN.blur, FUNKEN.laenge[0] * MASSSTAB, FUNKEN.laenge[1] * MASSSTAB) / ul;
      FK[n * 3] = F.pos[j]; FK[n * 3 + 1] = F.pos[j + 1]; FK[n * 3 + 2] = F.pos[j + 2];
      FS[n * 3] = F.pos[j] - ux * L; FS[n * 3 + 1] = F.pos[j + 1] - uy * L; FS[n * 3 + 2] = F.pos[j + 2] - uz * L;
      FH[n] = h; n++;
    }
    funk.g.instanceCount = zaehler.funken = n;
    for (const a of funkListe) a.needsUpdate = true;
  }

  return { nachSchritt, aktualisiere, explosion, puff, zaehler };
}
