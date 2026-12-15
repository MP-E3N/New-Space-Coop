// ZWECK: Einfache KI für Gegnerschiffe (S4): auf Abstand gehen, Breitseite zudrehen, feuern (das Feuern ist automatisch).
// LIEFERT: steuereKi(welt, befehl) — einmal je Sim-Schritt, für alle Schiffe mit s.ki · SCHWIERIGKEIT · erstelleKi(versatz)
//          KI_KLASSE (S5: Abstände je Schiffsklasse)
// S6: Die KI wählt ihr Ziel per Befehl 'ziel' (wie der Spieler) und feuert Raketen im Takt KI.raketenTakt.
// S5: Mehrere Gegner kämpfen EINZELN (Nutzer-Entscheidung): jeder nimmt sein nächstes Ziel, keine Absprache, keine Formation.
// WIE: Die KI denkt nur alle `denken` Sekunden nach (Reaktionszeit) und gibt dann BEFEHLE wie ein Spieler (kurs, schub).
//      WARUM Befehle statt direkt am Schiff drehen: dieselbe Physik und dieselben Regeln wie der Spieler, und im Koop
//      rechnet der Gastgeber die KI mit denselben Befehlen.
//   1) Weit weg (> anflugAb): direkt auf den Gegner zu, VOLL — dabei kommt die Bugwaffe zum Zug.
//   2) Zu nah (< zuNah): abdrehen und Abstand gewinnen.
//   3) Dazwischen: Kurs quer zum Gegner, sodass er in einer Breitseite liegt. Ist der Abstand größer als `wunsch`, dreht sie
//      etwas zu ihm hin, sonst etwas weg (so pendelt sie sich auf Breitseiten-Abstand ein).
//      Seite: Liegt der Gegner deutlich auf der anderen Seite (er ist vor dem Bug oder hinter dem Heck durchgezogen), nimmt
//      sie diese Seite. WARUM nicht „die geladene Seite zudrehen“: ein halber Kreis dauert ~40 s, länger als das Nachladen (12 s).
// SCHWIERIGKEIT (Nutzer-Entscheidung S4: wählbar). NORMAL = gleich stark wie der Spieler, nur der KI-Verstand unterscheidet sich.
// REGEL: kein Three.js, kein DOM, kein Math.random.

import { DT } from './konstanten.js';

const ZWEI_PI = Math.PI * 2;
const klemme = (v, a, b) => (v < a ? a : v > b ? b : v);
const kurzWinkel = (d) => d - ZWEI_PI * Math.floor((d + Math.PI) / ZWEI_PI);
const peilung = (ax, ay, bx, by) => Math.atan2(bx - ax, by - ay);
const norm = (k) => ((k % ZWEI_PI) + ZWEI_PI) % ZWEI_PI;

export const SCHWIERIGKEIT = Object.freeze({
  //            Denkpause s · × Nachladezeit · × Streuung · × Hülle · Vorhalt s (zielt mit dem Kurs dorthin, wo der Spieler gleich ist)
  leicht: Object.freeze({ name: 'LEICHT', denken: 2.5, nachlade: 1.35, streu: 2.5, huelle: 0.8, vorhalt: 0 }),
  normal: Object.freeze({ name: 'NORMAL', denken: 1.0, nachlade: 1.0, streu: 1.0, huelle: 1.0, vorhalt: 0 }),
  schwer: Object.freeze({ name: 'SCHWER', denken: 0.5, nachlade: 0.85, streu: 0.8, huelle: 1.15, vorhalt: 4 }),
});

export const KI = Object.freeze({
  anflugAb: 5200,  // m: weiter weg → direkt hin
  wunsch: 3300,    // m: Wunschabstand für die Breitseite (Reichweite 4,5 km)
  zuNah: 1500,     // m: näher → abdrehen
  korrektur: 0.5,  // rad: so weit dreht sie höchstens zum Gegner hin / von ihm weg (bei 2 km Abweichung)
  wechselAb: 0.5,  // rad (≈ 30°): so weit muss der Gegner auf der anderen Seite liegen, damit sie die Seite wechselt
  raketeAb: 7000,  // S6: m — näher als das feuert sie Raketen (nur Schiffe mit Raketen)
  raketenTakt: 25, // S6: s zwischen zwei Raketen der KI (× Nachlade-Faktor der Schwierigkeit) → 8 Raketen in gut 3 Minuten
});

/** S5: Werte je Schiffsklasse. Die Fregatte LAUERT: Sie sucht sich einen Punkt schräg hinter dem Ziel (`lauer` m weit,
 *  `lauerWinkel` neben dem Heck) — außerhalb beider Breitseiten-Fächer (50°–130°) — und fährt dort mit. Ihr Rundum-Turm trifft
 *  von überall. WARUM: Im ersten Versuch kreiste sie querab wie der Kreuzer und fuhr damit genau in dessen Breitseite (ein Spieler,
 *  der nur dastand, gewann gegen zwei Fregatten auf SCHWER). So muss der Spieler drehen, um sie in den Fächer zu bekommen; dreht
 *  er hart, wandert der Lauerpunkt schneller, als sie folgen kann — das ist seine Chance. */
export const KI_KLASSE = Object.freeze({
  kreuzer: KI,
  fregatte: Object.freeze({ ...KI, zuNah: 1000, lauer: 2000, lauerWinkel: 0.6, lauerNah: 900 }),
});

/** versatz (s): S5 — mehrere KI-Schiffe sollen nicht alle im selben Schritt nachdenken (sähe wie Gleichschritt aus). */
export function erstelleKi(versatz = 0) {
  return { denkUhr: versatz, seite: 0, viertel: 0, lage: 'anflug', raketenUhr: KI.raketenTakt * 0.4 + versatz };
}

function naechsterGegner(welt, s) {
  let best = null, d = Infinity;
  for (const z of welt.schiffe) {
    if (z.seite === s.seite || z.zerstoert || z.seite === 'ziel') continue;
    const a = Math.hypot(z.x - s.x, z.y - s.y);
    if (a < d) { d = a; best = z; }
  }
  return best;
}


export function steuereKi(welt, befehl) {
  const W = SCHWIERIGKEIT[welt.schwierigkeit] ?? SCHWIERIGKEIT.normal;
  for (const s of welt.schiffe) {
    if (!s.ki || s.zerstoert) continue;
    const k = s.ki;
    k.raketenUhr -= DT;
    k.denkUhr -= DT;
    if (k.denkUhr > 0) continue;
    k.denkUhr = W.denken;

    const z = naechsterGegner(welt, s);
    if (!z) { k.lage = 'ruhe'; befehl(welt, { schiff: s.id, art: 'schub', stufe: 1 }); continue; }
    const KI = KI_KLASSE[s.typ] ?? KI_KLASSE.kreuzer;
    if (s.zielId !== z.id) befehl(welt, { schiff: s.id, art: 'ziel', ziel: z.id }); // S6
    if (s.raketen?.vorrat > 0 && k.raketenUhr <= 0 && Math.hypot(z.x - s.x, z.y - s.y) < KI.raketeAb) {
      befehl(welt, { schiff: s.id, art: 'rakete' });
      k.raketenUhr = KI.raketenTakt * W.nachlade;
    }
    const zx = z.x + z.vx * W.vorhalt, zy = z.y + z.vy * W.vorhalt;
    const d = Math.hypot(zx - s.x, zy - s.y);
    const peil = peilung(s.x, s.y, zx, zy);
    let kurs, schub;

    if (d > KI.anflugAb) {
      k.lage = 'anflug'; k.seite = 0;
      kurs = peil; schub = 3;
    } else if (d < KI.zuNah) {
      k.lage = 'abdrehen';
      if (!k.seite) k.seite = kurzWinkel(peil - s.kurs) >= 0 ? 1 : -1;
      kurs = peil + Math.PI - k.seite * 0.5; // weg vom Gegner, die zugewandte Seite bleibt eher dran
      schub = 3;
    } else if (KI.lauer) {
      // S5: Lauerpunkt hinter dem Ziel, auf der Seite, auf der die Fregatte gerade ist (Wechsel erst mit Abstand, kein Flattern)
      k.lage = 'lauern';
      const vomZiel = kurzWinkel(peilung(z.x, z.y, s.x, s.y) - z.kurs);
      if (!k.viertel || k.viertel * vomZiel < -KI.wechselAb) k.viertel = vomZiel >= 0 ? 1 : -1;
      const r = z.kurs + k.viertel * (Math.PI - KI.lauerWinkel);
      const px = zx + Math.sin(r) * KI.lauer, py = zy + Math.cos(r) * KI.lauer;
      const dp = Math.hypot(px - s.x, py - s.y), zumPunkt = peilung(s.x, s.y, px, py);
      // weit weg: direkt hin · nah: mit dem Ziel mitfahren und nur noch nachkorrigieren
      kurs = z.kurs + kurzWinkel(zumPunkt - z.kurs) * klemme(dp / KI.lauerNah, 0, 1);
      const voraus = Math.cos(kurzWinkel(zumPunkt - s.kurs)) > 0;
      schub = dp > 300 && voraus ? 3 : Math.hypot(z.vx, z.vy) > 60 ? 2 : 1;
    } else {
      k.lage = 'breitseite';
      // +1 = Gegner an Steuerbord (rechts), −1 = an Backbord. Erst die Seite, die weniger Drehen kostet.
      const rel = kurzWinkel(peil - s.kurs);
      if (!k.seite || k.seite * rel < -KI.wechselAb) k.seite = rel >= 0 ? 1 : -1;
      const korr = klemme((d - KI.wunsch) / 2000, -1, 1) * KI.korrektur; // > 0: zu weit → zu ihm hin
      kurs = peil - k.seite * (Math.PI / 2 - korr);
      schub = d > KI.wunsch + 800 ? 3 : 2;
    }
    befehl(welt, { schiff: s.id, art: 'kurs', kurs: norm(kurs) });
    if (s.schubStufe !== schub) befehl(welt, { schiff: s.id, art: 'schub', stufe: schub });
  }
}
