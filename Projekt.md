# Flottenbund (Arbeitstitel) — Koop-Flottengefechte in 3D

Ein 3D-Raumkampfspiel, in dem **mehrere Spieler gemeinsam eine Flotte bilden**. Jeder Spieler ist Kapitän
**genau eines großen, trägen Kriegsschiffs**. Zusammen kämpfen sie auf einer Schlachtkarte gegen eine KI-Flotte.

**Stand (2026-12-15):** Im Browser-Prototyp sind **S1 – Schiff fahren**, **S2 – Wegpunkte**, **S3 – Waffen** und **S4 – KI-Gegner** abgenommen. **S5 – Mehrere Gegner** (mit der neuen Fregatte) ist abgenommen (2026-12-15). **S6 – Zielsystem, Türme, Raketen** ist abgenommen (2026-12-15).
Unreal ist noch nicht installiert.

**Zuerst ein Browser-Prototyp (Entscheidung 2026-12-13):** Bevor Unreal installiert wird, entsteht in `prototyp/`
ein kleiner Prototyp mit Three.js + Vite (Port 5182). Er soll nur das Grundgefühl testen: Schiff fahren, Wegpunkte,
Waffen, ein KI-Gegner. Es gibt dort noch keinen Koop und nur Platzhalter-Grafik. Spiellogik (`src/sim/`) und Grafik (`src/grafik/`)
bleiben strikt getrennt, damit später Koop möglich ist. Der Fahrplan S1–S4 steht in `PROMPT-Prototyp.md`.
Aus Schwarmfront werden **als Kopie direkt übernommen** (Nutzerwunsch, weil sie schon ausgefeilt sind): das Retro-Bildrauschen
(`src/gefecht/rauschen.js` + CSS) und die Waffen- und Explosions-Optik (`src/grafik/waffen/shader.js`, `flakgrafik.js`, `raketengrafik.js`).
Wenn der Prototyp Spaß macht, wird das Spiel in Unreal richtig gebaut (Meilensteine unten). Der Code wird dabei nicht übernommen, die Spielregeln und Erkenntnisse schon.

## Prototyp (Browser, `prototyp/`)
| Schritt | Inhalt | Stand |
|---|---|---|
| S1 | Schiff fahren: Schubstufen, Ruder, Trägheit, Kamera | abgenommen 2026-12-13 |
| S2 | Wegpunkte per Rechtsklick, Autopilot fährt die Route mit Trägheit ab | abgenommen 2026-12-14 |
| S3 | Breitseiten + Bugwaffe mit Schwarmfront-Optik, Feuer automatisch, Zielschiff | abgenommen 2026-12-14 |
| S4 | KI-Gegner (Schwierigkeit wählbar), Schild + Hülle, Zerstörung, Neustart | abgenommen 2026-12-14 |
| S4b | Deine Anmerkungen: Drehen auf der Stelle, nahe Wegpunkte, kleinere Wegpunkt-Marken | abgenommen 2026-12-14 |
| S5 | Mehrere Gegner, die einzeln kämpfen, neue kleinere Klasse Fregatte, Knopf LAGE, Feindmarken | abgenommen 2026-12-15 |
| S6 | Zielsystem (Klick/Tab/X), Decktürme mit Raketenabwehr, gelenkte Raketen (F) — auch für den KI-Kreuzer | abgenommen 2026-12-15 |

### Starten
In PowerShell im Ordner `Flottenbund\prototyp`: `npm run dev` startet die Seite auf **http://localhost:5182**.
Mit `npm test` laufen die Sim-Tests ohne Browser (Fahrgefühl, Wegpunkte, Waffen, Gefecht, mehrere Gegner, Zielsystem/Türme/Raketen, Wächter für die Trennung Sim/Grafik; 70 Tests).
(Für Claude: Vorschau-Eintrag `flottenbund` in `Projekte\.claude\launch.json`.)

### Steuerung (S1–S6)
| Taste | Wirkung |
|---|---|
| **W / S** (oder ↑ / ↓) | Schubstufe hoch / runter: STOPP · LANGSAM · HALB · VOLL |
| **A / D** (oder ← / →) | Ruder eine Stufe nach links / rechts: HART L · LINKS · MITTE · RECHTS · HART R (bleibt stehen) |
| **Leertaste** | Ruder MITTE |
| **Rechtsklick** auf die Karte | neue Route mit einem Wegpunkt (ersetzt die alte) |
| **Umschalt + Rechtsklick** | Wegpunkt hinten anhängen (bis 20 Punkte) |
| **Esc / Entf** (oder ✕ in der Brückenanzeige) | Route löschen, Ruder MITTE |
| **Mausrad** | Zoom (150 m bis 14 km), schaltet auf freie Kamera |
| **Linke Maus ziehen** | Kamera drehen und neigen (freie Kamera) |
| **C** | Kamera: Verfolger · Übersicht · Frei (wie in Schwarmfront) |
| **Linksklick** auf einen Gegner (oder seine Raute, oder seinen Eintrag unter GEGNER) | Ziel wählen (S6). Klick ins Leere wählt ab. Ziehen dreht weiter nur die Kamera |
| **Tab** / **X** | nächstes Ziel (nach Abstand) / Ziel abwählen (S6) |
| **F** | Rakete auf das gewählte Ziel (S6) |
| **R** (oder ↻ NEUSTART unten rechts) | neues Gefecht (S4) |
| Knopf **LAGE: …** unten rechts | Welche Gegner kommen: DUELL · 2 FREGATTEN · KREUZER + 2 FREGATTEN, gilt ab dem nächsten Neustart (S5) |
| Knopf **KI: …** unten rechts | Schwierigkeit LEICHT · NORMAL · SCHWER, gilt ab dem nächsten Neustart (S4) |
| **P** | Pause · **F9** Bildrauschen an/aus · **H** Tastenhilfe aus/an |
Die Stufen lassen sich auch in der Brückenanzeige unten links anklicken. Unten rechts: ⚙ REGLER (Rauschen-Stärke 0–200 %), Rauschen, Pause.

**Wegpunkte (S2):** Die Schubstufe ist dein **Reisetempo** (W/S wirkt weiter). Vor engen Kurven nimmt der Autopilot selbst Fahrt weg
und gibt danach wieder Gas bis zur Schubstufe (S2b). Er hält dabei nie an, er fährt mindestens 20 m/s. Steht das Schiff, schaltet ein neuer
Wegpunkt auf HALB. Ruder von Hand (A/D/Leertaste oder Klick auf eine Ruderstufe) nimmt dem Autopiloten das Ruder ab, die Route endet.
Nach dem letzten Punkt geht das Ruder auf MITTE, und das Schiff fährt geradeaus weiter. Es hält nicht an.
Auf der Karte: gestrichelte Linie zu nummerierten Ringen, das aktuelle Ziel ist hell und pulsiert, ein bläuliches Lot zeigt, wo das Schiff auf der Karte steht.
In der Brückenanzeige: AUTOPILOT, Anzahl Punkte, Abstand zum nächsten Punkt und Gesamtweg. Bremst er für eine Kurve, steht dort
„drosselt für Kurve · Soll N m/s“, und der Soll-Strich im Fahrtbalken wird orange und rückt auf das Kurventempo.

### Fahrwerte des Platzhalter-Kreuzers (S1)
320 m lang. Tempo je Stufe 0 / 25 / 55 / 90 m/s. Von 0 auf VOLL braucht er etwa 33 s. Von VOLL bis zum Stillstand sind es etwa 53 s und 2,4 km.
Der Wendekreis bei hartem Ruder hat bei VOLL etwa 1,1 km Radius (ein Vollkreis dauert 77 s), bei LANGSAM etwa 0,6 km.
Das Ruder braucht 2,5 s von MITTE bis HART, und das Schiff kommt erst ein paar Sekunden danach richtig ins Drehen.
In der Kurve rutscht es etwas nach außen. Alle Werte stehen in `prototyp/src/sim/schiffstypen.js`.

### Autopilot (S2)
- **Kurven schneiden:** Wie in der Seefahrt (Ruderlegepunkt) schaltet er schon vor dem Wegpunkt auf den nächsten um, früher bei weitem
  Wendekreis und scharfer Ecke. Gemessen: Bei 90°-Ecken bleibt er 70–140 m am Punkt, bei sehr spitzen Ecken (135°) 350–430 m.
- **Kein Pendeln:** Das Ruder wird stufenlos gestellt, mit Gegenruder, bevor der Zielkurs erreicht ist. Gemessen: kein Ruderwechsel im
  5-km-Quadrat, auf langen Geraden schwankt der Kurs um weniger als 0,3°.
- **Punkt im eigenen Wendekreis** (z. B. dicht hinter oder neben dem Schiff): Er fährt erst geradeaus weiter und wendet dann, statt endlos zu kreisen.
- **Tempo vor Kurven (S2b):** Für jede Ecke plant er ein Kurventempo: Der Bogen darf höchstens die halbe kürzere Strecke an der
  Ecke verbrauchen. Davor bremst er rechtzeitig ab (gleichmäßige Verzögerung), danach beschleunigt er wieder. Auch das Eindrehen
  auf den nächsten Punkt zählt als Ecke. Gemessen bei VOLL: Am 5-km-Quadrat fällt er nie unter 60 m/s. Vor einer Kehre (zwei 90°-Ecken,
  1,5 km Versatz) geht er auf etwa 40–50 m/s herunter, bei Haarnadeln (über 140°) bis auf 20 m/s.
- **Angehängte Punkte (S2b):** Früher umgeschaltet wird nur noch, wenn das Schiff schon grob auf den Punkt zufährt (< 35° daneben).
  Außerdem höchstens nach der halben Länge der nächsten Strecke. Vorher konnte ein Umschalt-Klick den ersten Punkt sofort abhaken,
  und dicht geklickte Punkte wurden übersprungen. Gemessen: vier Punkte im Abstand von 1–1,5 km, nacheinander angehängt, werden
  alle in 46–200 m passiert.
- **Kurve vorplanen (S2c):** Eingelenkt wird am vollen Ruderlegepunkt plus 3,5 s Ruderverzug, höchstens 60 % der nächsten Strecke vorher.
  Plan und Umschalten rechnen gleich, so ist das Schiff beim Einlenken schon auf Kurventempo. Gemessen: Es dreht 450–1200 m vor dem Punkt.
- **Erreicht** gilt ein Punkt bei < 200 m Abstand oder wenn das Schiff ihn in < 600 m Abstand passiert hat.
- Einstellwerte stehen in `ROUTE` in `prototyp/src/sim/route.js`.

### Waffen (S3)
Alle Waffen feuern **automatisch** (deine Entscheidung): Sobald eine Waffe geladen ist und ein Gegner mit Vorhalt in ihrem Fächer und in Reichweite liegt, schießt sie.
Deine Aufgabe ist das Manövrieren: das Schiff so drehen, dass der Gegner in einem Fächer liegt.
| Waffe | Fächer | Reichweite | Nachladen | Salve |
|---|---|---|---|---|
| BACKBORD / STEUERBORD (Breitseiten) | 80° quer zur Seite | 4,5 km | 12 s | 6 Rohre nacheinander (< 1 s), 750 m/s, je 10 Schaden |
| BUG | 24° nach vorn | 6,5 km | 20 s | 1 schweres Geschoss, 1100 m/s, 45 Schaden |
- **Auf der Karte:** je Waffe ein bernsteinfarbener Fächer bis zur Reichweite. Kräftig = geladen, blass mit Ladebogen am Rand = lädt nach.
- **Brücke:** Zeile WAFFEN (je Waffe Ladebalken und BEREIT / FEUER / LÄDT n s) und Zeile ZIEL (Abstand, Peilung, Treffer am Zielschiff).
- **Zielschiff (nur S3):** stand 4 km rechts voraus und schoss nicht zurück. Seit S4 ist dort der KI-Gegner (das Zielschiff gibt es nur noch in den Tests).
- **Vorhalt:** Die Geschosse erben das Schiffstempo, gezielt wird mit der relativen Geschwindigkeit. Auch bei voller Fahrt trifft man ein stehendes Ziel.
- **Optik:** Leuchtspur, Mündungsblitz mit Flammenzunge, Einschlag mit Glutkern, Funken und Glutballen. Am Ende der Reichweite zerlegt sich ein Geschoss in einen kleinen Puff.
- Werte stehen in `WAFFEN_DATEN` in `prototyp/src/sim/waffen.js`.

### Drehen auf der Stelle (S4b, deine Anmerkungen nach S4)
- **Manövrierdüsen:** Im Stand dreht das Schiff mit hartem Ruder jetzt 4 °/s (vorher 1,2 °/s), 180° dauern etwa 47 s. Die Düsen blenden bis 15 m/s aus. Bei Fahrt bleibt der weite Wendekreis wie in S1.
- **Wegpunkt zu nah neben oder hinter dem Schiff:** Liegt er so, dass das Schiff ihn selbst mit Kurventempo (20 m/s) nicht im Bogen erreicht, nimmt der Autopilot alle Fahrt weg und dreht auf der Stelle, bis der Bug hinzeigt. Danach fährt er los. In der Brücke steht dann „hält an und dreht auf der Stelle“.
- **Wegpunkt dicht am Schiff (unter 200 m):** Vorher wurde er sofort abgehakt, und nichts passierte. Jetzt dreht sich das Schiff erst hin. Ein Klick dicht neben das Schiff heißt also: Dreh dich dorthin.
- **Wegpunkt-Marken:** Sie wachsen beim Herauszoomen nur noch mit der Wurzel des Abstands und höchstens auf das 2,2-Fache. Vorher wuchsen sie linear bis aufs 7-Fache, ein Ring war dann fast 1 km groß.
- Werte: `drehMin`/`drehMinBis` in `schiffstypen.js`, `drehenAb`/`drehenBis` in `ROUTE` (`route.js`).

### KI-Gegner und Schaden (S4)
Deine Entscheidungen: **ein Schild ums ganze Schiff, der nachlädt**, **Duell etwa 3–4 Minuten**, **Schwierigkeit wählbar**.
- **Gegner:** derselbe Kreuzer mit derselben Physik und denselben Waffen (rostrot). Er startet gut 9 km entfernt rechts voraus und hält auf dich zu.
- **Schaden:** Schild 100, Hülle 480. Treffer gehen erst auf den Schild, dann auf die Hülle. Der Schild lädt erst nach 15 s ohne Treffer wieder, mit 3 Punkten je Sekunde (leer → voll in 33 s).
  Hält der Schild einen Treffer ab, leuchtet eine bläuliche Blase um das Schiff auf.
- **Zerstörung:** Bei Hülle 0 gibt es eine große Explosion und danach eine Kette kleinerer Explosionen längs des Rumpfs (Schwarmfront-Optik). Das Wrack treibt dunkel aus. In der Mitte erscheint **SIEG** oder **NIEDERLAGE** mit der Gefechtsdauer und Neustart-Knöpfen je Schwierigkeit.
- **KI:** Sie gibt Befehle wie ein Spieler (neuer Befehl `kurs` = Kurs halten, dazu `schub`). Weiter als 5,2 km: direkt auf dich zu, VOLL (die Bugwaffe kommt zum Zug).
  Zwischen 1,5 und 5,2 km: Kurs quer zu dir, sodass du in einer Breitseite liegst, und auf etwa 3,3 km Abstand einpendeln. Näher als 1,5 km: abdrehen.
  Sie wechselt die Seite nur, wenn du vor ihrem Bug oder hinter ihrem Heck durchgezogen bist. Grund: Ein halber Kreis dauert etwa 40 s, länger als das Nachladen (12 s).
  In der Brücke steht in der Zeile ZIEL, was sie gerade tut („hält auf dich zu“, „zeigt die Breitseite“, „dreht ab“).
- **Schwierigkeit** (nur der Gegner, dein Schiff bleibt gleich):

| | Reaktion | Nachladen | Streuung | Hülle | Vorhalt beim Kurs |
|---|---|---|---|---|---|
| LEICHT | alle 2,5 s | × 1,35 | × 2,5 | × 0,8 | nein |
| NORMAL | jede Sekunde | gleich wie du | gleich | gleich | nein |
| SCHWER | alle 0,5 s | × 0,85 | × 0,8 | × 1,15 | 4 s (zielt mit dem Kurs dorthin, wo du gleich bist) |

- **Gemessen (Sim ohne Browser):** Wer stehen bleibt, verliert gegen NORMAL nach etwa 3 Minuten, gegen SCHWER nach knapp 3, gegen LEICHT nach knapp 4. Wer nur im Kreis fährt, verliert nach etwa 4,5 Minuten (NORMAL).
  Gewinnen muss man also durch Manövrieren: den Gegner in einen geladenen Fächer drehen, ohne selbst lange in seinem zu liegen.
- Werte stehen in `schiffstypen.js` (Schild/Hülle), `KI` und `SCHWIERIGKEIT` in `prototyp/src/sim/ki.js`.

### Mehrere Gegner und Fregatte (S5)
Deine Entscheidungen: **mehr KI-Gegner**, sie **kämpfen einzeln** (keine Formation, kein gebündeltes Feuer), dazu **eine zweite, kleinere Klasse**.
- **Lagen** (Knopf LAGE, im Browser gemerkt, gilt ab Neustart): **DUELL** (wie S4, Standard) · **2 FREGATTEN** · **KREUZER + 2 FREGATTEN**.
  Die Fregatten starten links und rechts voraus, weiter auseinander als der Kreuzer, und sind schneller da.
- **Fregatte:** 140 m lang (Kreuzer 320 m). VOLL 130 m/s (Kreuzer 90), 0 auf VOLL in etwa 26 s, Wendekreis halb so weit. Schild 50, Hülle 150.
  Waffe: ein **Turm, der rundum schießt**, 3,2 km weit, alle 7 s zwei leichte Schüsse zu je 5. Sie ist schwach, aber schwer zu fassen.
- **Fregatten-KI „lauert achtern“:** Sie sucht sich einen Punkt 2 km schräg hinter deinem Heck (etwa 34° neben dem Heck), also außerhalb
  beider Breitseiten-Fächer, und fährt dort mit. Ihr Turm trifft von überall. Dreht dein Kreuzer hart, wandert dieser Punkt schneller, als sie folgen kann:
  Das ist deine Chance, sie in einen Fächer zu bekommen. Näher als 1 km dreht sie ab.
  Erster Versuch (verworfen): Sie kreiste querab wie der Kreuzer und fuhr damit genau in deine Breitseite. Wer nur dastand, gewann sogar auf SCHWER.
- **Einzeln:** Jede KI nimmt ihr nächstes Ziel und denkt zu eigener Zeit (versetzt). Der KI-Kreuzer verhält sich wie in S4.
- **Ende:** SIEG erst, wenn alle Gegner zerstört sind. Die Tafel zählt sie („Alle 3 Gegner zerstört“ bzw. „1 von 3 Gegnern zerstört“).
- **Brücke:** Die Zeile heißt jetzt **GEGNER** und listet alle fremden Schiffe: das nächste hell und zuerst, die anderen gedämpft, Wracks einzeilig am Ende.
- **Feindmarken:** Über jedem heilen Gegner steht eine rote Raute, die auf dem Schirm immer gleich groß ist (Kreuzer groß, Fregatte klein).
  Sie blendet aus, wenn das Schiff selbst groß genug im Bild ist. Grund: Aus der Übersicht sah man vorher keinen Gegner.
- **Gemessen (Sim ohne Browser, NORMAL):** Zwei Fregatten besiegen einen Spieler, der nur dasteht, nach etwa 4,5 Minuten (LEICHT knapp 5,5, SCHWER 4).
  Ein Spieler-Ersatz, der wie die KI kämpft (nur Breitseite querab), gewinnt gegen zwei Fregatten nur auf LEICHT. Gegen eine allein gewinnt er.
  Der Verband (Kreuzer + 2 Fregatten) ist klar die schwerste Lage. Wer dasteht, ist nach gut 2 Minuten verloren. Das ist Absicht, später kommen Mitspieler dazu.
- Werte: Fregatte in `schiffstypen.js`, Turm in `WAFFEN_DATEN` (`waffen.js`), `KI_KLASSE` in `ki.js`, Startpunkte in `LAGEN` (`welt.js`).

### Zielsystem, Türme und Raketen (S6)
Deine Entscheidungen: **Klick + Tab** zum Wählen, ein Ziel wirkt **bevorzugt**, Raketen **gelenkt mit Vorrat**, **alle Kreuzer** bekommen Türme und Raketen, und die **Türme fangen Raketen ab**.
- **Zielsystem:** Linksklick auf einen Gegner (Fangradius 28 px oder der halbe Rumpf) oder auf seinen Eintrag in der Zeile GEGNER wählt ihn. Klick ins Leere oder X wählt ab, Tab blättert nach Abstand.
  Ein Klick zählt nur ohne Ziehen (unter 6 px und 0,4 s), damit Kamera-Drehen nichts abwählt. Neuer Sim-Befehl `ziel`. Ein zerstörtes Ziel wird von selbst abgewählt.
  **Bevorzugt:** Jede Waffe schießt auf das gewählte Ziel, sobald es in ihrem Fächer und in Reichweite liegt, sonst wie bisher auf den nächsten Gegner.
  Anzeige: Die Raute wird bernsteinfarben, dazu ein drehender Zielrahmen und eine gestrichelte Linie von dir zum Ziel. In GEGNER steht „◆ ZIEL“.
- **Decktürme (Kreuzer, vorn + achtern):** schießen rundum, 1,9 km weit, alle 8 s zwei leichte Schüsse zu je 3 Schaden. Gegen Schiffe sind sie schwach, ihre Hauptaufgabe ist die
  **Raketenabwehr**. Eine feindliche Rakete näher als 2 km geht jedem Schiff vor. Ein Turm-Geschoss, das näher als 20 m an ihr vorbeifliegt, zerstört sie mit 8 % Wahrscheinlichkeit
  (Seed-Zufall, also im Gleichlauf). Gemessen: Eine einzelne Rakete wird in etwa 45 % der Fälle abgefangen, von zwei kurz nacheinander etwas weniger. Lohnend sind also Paare.
  Der Fregatten-Turm (S5) fängt auf dieselbe Weise ab. In der Brücke: ein Eintrag **TÜRME ×2**, mit ABWEHR, solange sie auf eine Rakete schießen. Die Türme drehen sich sichtbar zu ihrem Ziel.
  Verworfen: Der Kreuzer bekam zuerst den Fregatten-Turm (3,2 km, Schaden 5). Damit waren die Fregatten harmlos, und ein Spieler, der nur dastand, gewann gegen zwei.
  Ebenso verworfen: die reine Geometrie ohne Wahrscheinlichkeit. Eine Rakete, die genau anfliegt, wurde damit zu 100 % abgeschossen, auch mit nur 6 m Radius.
- **Raketen (F):** nur mit gewähltem Ziel. Vorrat 8 je Gefecht, 4 s Pause zwischen zwei Starts. Sie starten vom Deck in Richtung Ziel, beschleunigen auf 320 m/s, drehen höchstens 30 °/s
  auf einen Vorhaltepunkt und richten 50 Schaden an (eine volle Breitseite: 60). Ist das Ziel weg, fliegen sie geradeaus weiter und verpuffen nach 45 s.
  Optik aus Schwarmfront kopiert (`raketengrafik.js`: Körper, Glühpunkt, Rauchfahne), × 2,5. Eigene Raketen glühen weiß-gelb, feindliche rot. Beim Start gibt es Blitz und Rauch am Deck, beim Abfangen einen Puff.
  Brücke: Zeile **RAKETEN** mit Vorrat-Kästchen, Zustand und Warnung „⚠ n RAKETEN IM ANFLUG“.
- **KI:** Sie wählt ihr Ziel mit demselben Befehl. Der KI-Kreuzer feuert ab 7 km alle 25 s eine Rakete (LEICHT seltener, SCHWER öfter). Fregatten tragen keine Raketen.
- **Gemessen (NORMAL):** Duell, Spieler steht still: verloren nach etwa 2,5 Minuten. Zwei Fregatten, Spieler steht still: knapp, auf SCHWER verloren nach etwa 4 Minuten, auf LEICHT gewonnen.
  Ein Spieler-Ersatz, der Raketen nutzt, schlägt zwei Fregatten sicher. Der Verband bleibt die schwerste Lage.
- Werte: `RAKETE` in `raketen.js`, `ABWEHR` und `deckturm` in `waffen.js`, `raketeAb`/`raketenTakt` in `KI` (`ki.js`).

### Aufbau
- `src/sim/`: reine Spiellogik im festen Takt (30 Hz), ohne Three.js, DOM, `Math.random` und Uhrzeit.
  `welt.js` (Zustand + Schritt + Befehle), `schiff.js` (Bewegung), `route.js` (Autopilot, S2), `waffen.js` (S3: Waffen, Zielwahl mit Vorhalt, Salven, Geschosse, Treffer; Ereignisse `welt.ereignisse` gelten nur einen Schritt), `schaden.js` (S4: Schild, Hülle, Zerstörung, `welt.ende`), `ki.js` (S4: KI-Gegner und Schwierigkeit; S5: `KI_KLASSE`, Fregatte lauert), `schiffstypen.js` (Fahrwerte, Schild, Hülle; S5: Fregatte), `raketen.js` (S6: Start, Lenkung, Treffer), `konstanten.js`, `zufall.js` (Seed-Zufall als Daten).
  Befehle: `schub`, `ruder`, `route` (Punkte, anhängen ja/nein), `routeLoeschen`, `kurs` (S4: Kurs halten), `ziel` und `rakete` (S6). Zerstörte Schiffe nehmen keine Befehle an.
  `neustart(welt, …)` setzt dieselbe Welt zurück (`welt.runde` + 1), weil Grafik und Eingabe sie festhalten. Die Route ist Teil des Schiffszustands (also auch Koop-tauglich).
  Der Autopilot stellt `ruderSoll` und `tempoGrenze` (Kurventempo); `schiff.js` fährt dann höchstens min(Schubstufe, tempoGrenze).
  **Alles, was die Welt ändert, läuft über `befehl(welt, …)`.** Für Koop schickt ein Mitspieler später genau diese Befehle an den Gastgeber.
- `src/grafik/`: liest die Sim nur und zeichnet. Zwischen zwei Sim-Schritten wird weich übergeblendet (`lage.js`).
  `szene.js`, `sterne.js`, `karte.js` (Gitter + Kartenrand 20 × 20 km), `schiffgrafik.js` (Platzhalter-Rumpf, Triebwerksglühen,
  Positionslichter rot = links / grün = rechts, Kielspur), `routengrafik.js` (Route, Wegpunkte, Lot, Klick-Puls),
  `kamera.js` (Hülle: Schiffslage + Maus + Nebel) um `schwarmkamera.js` (S2c, aus Schwarmfront kopiert, nur Zoomgrenzen angepasst).
  `faechergrafik.js` (S3: Schussfächer + Ladebogen), `waffen/shader.js` + `waffen/flakgrafik.js` (S3: Schwarmfront-Optik, siehe unten).
  S4: `schiffgrafik.js` mit Schildblase und Wrack, `grafik.js` mit Explosionskette beim Untergang (S5: nach Schiffsgröße).
  S5: `feindmarken.js` (rote Rauten über Gegnern; S6: Zielrahmen und Ziellinie). S6: `waffen/raketengrafik.js` (Kopie aus Schwarmfront), Drehtürme in `schiffgrafik.js`, `schiffAmPunkt` in `grafik.js`.
  `grafik.js` liefert außerdem `nachSchritt(welt)` (nach JEDEM Sim-Schritt aufrufen, übernimmt Schüsse/Treffer in die Effekte) und `kartenPunkt(x, y)`: Bildschirmpunkt → Kartenpunkt für den Rechtsklick.
- `src/oberflaeche/`: Brückenanzeige mit Routenzeile, Zeile RUMPF und Tafel SIEG/NIEDERLAGE (`hud.js`), Tasten + Rechtsklick (`eingabe.js`), Knopfleiste mit Neustart, LAGE (S5) und KI-Schwierigkeit + Meldungen (`knoepfe.js`), `stil.css`.
- `src/main.js`: Hauptschleife (feste Sim-Schritte, Grafik so oft wie möglich).
- `tests/`: `fahren.mjs` (Anfahren, Bremsweg, Wendekreis, Ruderträgheit, Gleichlauf), `route.mjs` (Wegpunkt erreicht, 4-Punkte-Route,
  Kurven schneiden, kein Pendeln, Punkt hinter/neben dem Schiff, Anhängen, Hand am Ruder, Kartenrand, Gleichlauf; S2b: angehängte
  Punkte nicht überspringen, Bremsen vor der Kehre, wieder Gas danach, nie über der Schubstufe, kein Kreisen),
  `waffen.mjs` (S3: Fächer je Seite, Reichweite, Nachladen, Salve, Treffer, Vorhalt, Verpuffen, Gleichlauf),
  `gefecht.mjs` (S4: Schild vor Hülle, Schild-Nachladen, Zerstörung und Ende, Wrack, Kurs-Befehl, KI-Abstand, Duelldauer, Schwierigkeit, Neustart, Gleichlauf),
  `flotte.mjs` (S5: Lagen, Fregatte schneller/schwächer, Turm rundum, Lauern außerhalb der Fächer, einzeln denken, Ende nach dem letzten Gegner, Dauer gegen zwei Fregatten, eine Fregatte verliert, Gleichlauf im Verband),
  `abwehr.mjs` (S6: Ziel wählen/abwählen, bevorzugtes Ziel, Raketen-Vorrat und Pause, Lenkung, Verpuffen, Abfangquote, Türme gegen Schiffe, KI-Raketen, Gleichlauf),
  `reinheit.mjs` (Wächter: `src/sim/` bleibt sauber).
- **Aus Schwarmfront kopiert** (Herkunft steht jeweils im Dateikopf): `src/grafik/rauschen.js` (unverändert) und `src/grafik/rauschen.css`
  (`#rauschen`-Teil unverändert, Knöpfe/Regler im gleichen Aussehen). `src/grafik/schwarmkamera.js` (nur Zoomgrenzen angepasst).
  S6: `src/grafik/waffen/raketengrafik.js` (an `welt.raketen` angepasst, × 2,5). S3: `src/grafik/waffen/shader.js` (unverändert) und `src/grafik/waffen/flakgrafik.js` als **gekürzte Kopie** (deine Entscheidung):
  Spur, Mündungsfeuer, Kern, Glutballen, Funken, Einschlag und Explosion mit den Original-Werten. Türme, Füll-Flak, Gatling, Zerleger, Schrot
  und Blase sind weggelassen, alles um den Faktor 2,5 vergrößert für die weite Kamera. `raketengrafik.js` wird nicht gebraucht, weil es keine Raketen gibt.

## Leitidee
- **Genre-Vorbild:** taktische Flottengefechte, wie man sie aus Spielen wie *Battlefleet Gothic: Armada 2* kennt.
  Große Schiffe fahren mit Schwung, Kurven sind weit, Breitseiten feuern, und man gibt Befehle auf einer Schlachtkarte.
- **Der Unterschied:** Dort lenkt ein Spieler die ganze Flotte. Hier lenkt **jeder Spieler sein eigenes Schiff**,
  und die Flotte entsteht erst aus der Zusammenarbeit (Koop gegen KI).
- **Look:** große, detailreiche Schiffe im **gotischen Kathedralen-Stil**, nach **eigenen Entwürfen** und in einer **eigenen Welt**.

## Abgrenzung: Das ist kein Warhammer-40K-Spiel
Übernommen werden nur **allgemeine Spielideen** des Genres (Schiffe steuern, Schlachtkarte, Breitseiten, Befehle).
Spielmechaniken als solche sind nicht geschützt. **Nicht übernommen** wird alles, was zu Warhammer 40K oder
Battlefleet Gothic gehört:
- **keine Namen und Begriffe** wie Imperium, Space Marines, Chaos, Eldar, Orks, Warp, Lance, Nova Cannon oder Fraktionsnamen
- **keine Symbole** wie Doppeladler, Aquila oder Fraktionswappen
- **keine nachgebauten Schiffe:** eigene Silhouetten, eigene Proportionen, eigene Details
  (Prüffrage: *Würde jemand das Schiff für ein 40K-Schiff halten?* Wenn ja, umgestalten.)
- **keine Texte, Musik, Grafiken oder Bilder** aus diesen Spielen
- **gotische Architektur** (Spitzbögen, Strebepfeiler, Türme, Fensterrosen) **ist frei** und darf genutzt werden.

**Vor einem Verkauf:** einmal eine Fachperson für Marken- und Urheberrecht draufschauen lassen.

## Kernspiel (erste Version)
- **Ein Schiff pro Spieler**, 3 bis 5 Spieler, gegen eine KI-Flotte.
- **Steuerung:** Kurs und Geschwindigkeit vorgeben, das Schiff folgt träge mit Wendekreis und Schwung.
- **Waffen:** Breitseiten links und rechts, Bugwaffen nach vorn, jeweils mit Feuerwinkel und Nachladezeit.
- **Schaden:** Schilde, Panzerung vorn, seitlich und hinten, Rumpfpunkte, einfache Treffereffekte.
- **Schlachtkarte:** ein Gefechtsfeld mit wenigen Hindernissen, zum Beispiel Asteroiden oder Trümmer.
- **Ziel einer Partie:** zum Beispiel „alle Gegner zerstören“ oder „eine Stellung X Minuten halten“.
- **Später:** Spezialbefehle (Volle Kraft, Kehrtwende, Feuer bündeln), Schiffsklassen, Ausbau zwischen den Gefechten.

## Multiplayer
- **Zum Testen ohne eigenen Server:** Ein Spieler ist **Gastgeber** (Listen-Server) und berechnet Gefecht und KI.
  Die anderen verbinden sich mit ihm.
- Unreal bringt dafür ein eingebautes Netzwerksystem (Replikation) mit.
- **Später:** Verbindung über Steam (Freunde einladen) oder Epic Online Services, ggf. ein eigener Server, falls es größer wird.

## Technik
**Engine: Unreal Engine 5.** Für viel Grafik-Detail ist Unreal der stärkste Weg:
- **Nanite:** sehr detaillierte Modelle
- **Lumen:** realistisches Licht

Arbeitsweise mit Claude:
- **Spiellogik in C++**, nicht in Blueprints. C++ sind Textdateien, die Claude schreiben und ändern kann.
  Blueprints sind grafisch und für Claude kaum bearbeitbar. Blueprints also nur dünn, zum Beispiel für Modell- und Effekt-Zuweisung.
- **Bauen per Kommandozeile** (Unreal Build Tool), damit Claude selbst kompilieren und Fehler lesen kann.
- **Einschränkung:** Claude kann das Unreal-Fenster nicht so leicht ansehen wie eine Browser-Seite.
  Optisches Prüfen läuft über Screenshots, automatische Tests oder dich.

### Was auf dem Rechner noch fehlt
| Baustein | Stand | Bemerkung |
|---|---|---|
| Epic Games Launcher + Unreal Engine 5 | fehlt | ca. 60–100 GB |
| Visual Studio 2022 (C++-Spieleentwicklung) | fehlt | ca. 30–50 GB, nötig zum Kompilieren |
| Speicherplatz | 186 GB frei auf C: | reicht, wird aber knapp, wenn das Projekt wächst |
| Arbeitsspeicher | 16 GB | Unreal läuft, empfohlen sind aber 32 GB |
| Grafikkarte | RTX 4050 Laptop | Nanite/Lumen laufen, eher mittlere Einstellungen |

## Modelle und Grafik
- **Am Anfang Platzhalter:** einfache Formen oder kostenlose Sci-Fi-Modelle von **Fab** (Epics Marktplatz).
  Bei jedem Modell die Lizenz prüfen und in `ASSETS.md` notieren (Quelle, Lizenz, Verwendung).
- **Eigene Schiffe später:** mit Blender selbst bauen oder mit KI-3D-Generatoren beginnen und dann nacharbeiten.
- Die Erfahrungen aus Schwarmfront (Flak, Breitseiten, Brücke) dürfen als **Ideen** einfließen. Der Code wird nicht übernommen, weil die Engine eine andere ist.

## Meilensteine
| | Inhalt | Fertig, wenn |
|---|---|---|
| **M0** | Unreal und Visual Studio einrichten, leeres C++-Projekt, Bauen per Kommandozeile | Das Projekt startet, und Claude kann es selbst kompilieren |
| **M1** | Ein Schiff (Platzhalter) auf einer leeren Schlachtkarte steuern: Kurs, Tempo, Trägheit, Kamera | Ich fahre eine weite Kurve und spüre das Gewicht des Schiffs |
| **M2** | Breitseiten + Bugwaffe, ein KI-Gegnerschiff, Schaden und Zerstörung | Ich kann ein KI-Schiff im Duell versenken |
| **M3** | Koop mit 2 Spielern (Gastgeber + 1) gegen 2–3 KI-Schiffe | Zwei Rechner sehen dasselbe Gefecht flüssig |
| **M4** | 5 Spieler, eine Mission mit Ziel, einfache Absprache-Hilfen (Markierungen auf der Karte) | Eine komplette Partie mit Freunden ist spielbar |
| später | eigene Schiffsentwürfe im Kathedralen-Stil, Klassen, Spezialbefehle, Steam | — |

## Regeln
- **Kleinste Version zuerst.** Ein Meilenstein nach dem anderen, jeder wird von mir abgenommen.
- **Eigene Welt:** Namen, Symbole und Schiffe sind selbst erfunden (siehe Abgrenzung).
- **Kein Asset ohne geklärte Lizenz.**
- Am Ende jeder Runde: diese Datei aktualisieren (Stand, Starten, Aufbau) und kurze Testschritte für mich.

## Offene Fragen
- Name des Spiels und der eigenen Welt (Fraktionen, Gegner: Menschen? Aliens? Etwas ganz Eigenes?)
- Ansicht: eher Schlachtkarte von oben (taktisch) oder Kamera hinter dem eigenen Schiff, oder beides umschaltbar?
- Wie lange soll eine Partie ungefähr dauern (10, 20 oder 45 Minuten)?
- Soll das Spiel irgendwann auf Steam verkauft werden? Davon hängen Lizenzwahl und Rechtsprüfung ab.
