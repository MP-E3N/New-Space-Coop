// ZWECK: Fahrwerte der Schiffsklassen: Kreuzer (S1, Spieler und KI) und Fregatte (S5, nur KI).
// REGEL: Werte hier ändern, nicht im Rechenteil (schiff.js). Die Tests in tests/fahren.mjs prüfen die Grenzen,
//        die das Fahrgefühl ausmachen (Anfahrzeit, Bremsweg, Wendekreis). Wenn du hier drehst, laufen die Tests mit.

export const SCHIFFSTYPEN = Object.freeze({
  kreuzer: Object.freeze({
    name: 'Kreuzer',
    laenge: 320, breite: 56, hoehe: 30,          // m, nur für Grafik und spätere Treffer
    tempo: [0, 25, 55, 90],                      // m/s je Schubstufe: STOPP, LANGSAM, HALB, VOLL
    beschleunigung: 2.6,                         // m/s² → 0 auf VOLL in ~35 s
    verzoegerung: 1.7,                           // m/s² → VOLL auf STOPP in ~53 s (Gegenschub ist schwächer)
    ruderTempo: 0.4,                             // Ausschlag je Sekunde → von MITTE auf HART in 2,5 s
    wendeRadius: [380, 1100],                    // m bei hartem Ruder: bei Kriechfahrt … bei voller Fahrt
    drehMin: 4 * Math.PI / 180,                  // rad/s bei hartem Ruder im Stand (Manövrierdüsen) — Nutzerwunsch S4b: auf der
                                                 // Stelle drehen können (180° in etwa 47 s)
    drehMinBis: 15,                              // m/s: bis zu diesem Tempo blenden die Manövrierdüsen aus
    drehTraegheit: 2.2,                          // s, Zeitkonstante, bis die Drehrate dem Ruder folgt
    querDaempfung: 0.45,                         // 1/s, wie schnell das Seitwärtsrutschen in der Kurve abklingt
    // S4: Schaden (Nutzer: ein Schild ums ganze Schiff, lädt nach; Duell etwa 3–4 Minuten)
    huelle: 480,                                 // Rumpfpunkte — 0 = zerstört
    schild: 100,                                 // fängt Schaden ab, bevor die Hülle etwas abbekommt
    schildPause: 15,                             // s ohne Treffer, bis der Schild wieder lädt (länger als eine Nachladezeit)
    schildLaden: 3,                              // Punkte je Sekunde beim Nachladen (leer → voll in 33 s)
  }),
  // S5 (Nutzer-Entscheidung: eine zweite, kleinere Klasse): schnell und wendig, aber schwach. Ein drehbarer Turm statt
  // Breitseiten (waffen.js) — WARUM: Sie soll sich vom Kreuzer anders anfühlen. Sie kreist und stichelt, der Kreuzer muss sie
  // in seinen Fächer drehen. Eine Fregatte allein verliert gegen den Kreuzer, zwei sind lästig.
  fregatte: Object.freeze({
    name: 'Fregatte',
    laenge: 140, breite: 26, hoehe: 16,
    tempo: [0, 40, 85, 130],                     // VOLL ist um gut 40 % schneller als der Kreuzer
    beschleunigung: 5,                           // 0 auf VOLL in ~26 s
    verzoegerung: 3.5,
    ruderTempo: 0.8,
    wendeRadius: [200, 560],                     // halb so weit wie beim Kreuzer
    drehMin: 10 * Math.PI / 180,
    drehMinBis: 20,
    drehTraegheit: 1.2,
    querDaempfung: 0.7,
    huelle: 150,
    schild: 50,
    schildPause: 15,                             // wie beim Kreuzer länger als eine Breitseiten-Nachladezeit (12 s), sonst lädt er zwischen zwei Salven
    schildLaden: 2.5,
  }),
});
