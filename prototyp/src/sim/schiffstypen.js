// ZWECK: Fahrwerte der Schiffsklassen. In S1 gibt es nur eine Platzhalter-Klasse.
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
});
