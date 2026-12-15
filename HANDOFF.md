# HANDOFF — Flottenbund (Arbeitstitel)

Einstieg für die nächste Sitzung. Ausführlich: `Projekt.md` (Stand, Steuerung, Aufbau), Fahrplan: `PROMPT-Prototyp.md`.
Repository: https://github.com/MP-E3N/New-Space-Coop

## Hier stehen geblieben (2026-12-15)
- **S5 Mehrere Gegner ist abgenommen (2026-12-15, „passt“) und gepusht.** 61 Tests grün. Nichts ist offen oder uncommittet.
- Nutzer-Entscheidungen S5: mehr KI-Gegner · **einzeln kämpfen** · **zweite, kleinere Klasse** (Fregatte).
- **Nächste Sitzung:** Mit dem Nutzer den nächsten Schritt wählen: Koop-Probe im Browser (zwei Spieler, je ein Schiff) oder Wechsel zu Unreal (M0, etwa 100–150 GB).
- Browser-Prototyp in `prototyp/` (Three.js + Vite, Port 5182). Er testet das Grundgefühl, bevor in Unreal gebaut wird.
- Arbeitsweise: **immer nur ein Schritt**, dann Testschritte geben und auf das OK des Nutzers warten.

| Schritt | Inhalt | Stand |
|---|---|---|
| S1 | Schiff fahren (Schubstufen, Ruder, Trägheit, Kamera) | **abgenommen** |
| S2 | Wegpunkte, Autopilot mit Kurventempo und Vorplanen, Schwarmfront-Kamera | **abgenommen** (2026-12-14) |
| S3 | Breitseiten + Bugwaffe, Feuer automatisch, stehendes Zielschiff, Schwarmfront-Optik | **abgenommen** (2026-12-14) |
| S4 | KI-Gegner, Schild/Hülle, Zerstörung, Neustart, Schwierigkeit | **abgenommen** (2026-12-14), gepusht 726dcb0 |
| S4b | Nutzer-Anmerkungen: Drehen auf der Stelle, nahe Wegpunkte, kleinere Marken | **abgenommen** (2026-12-14), gepusht 0f02cb2 |
| S5 | Mehrere Gegner (einzeln), Fregatte mit Rundum-Turm + Lauer-KI, Knopf LAGE, Feindmarken | **abgenommen** (2026-12-15), gepusht |

**S3 kurz:**
- Feuer: Alles automatisch (Nutzer-Entscheidung).
- Sim: `src/sim/waffen.js` (Zielwahl mit Vorhalt, Salven, Geschosse, Treffer, Ereignisse je Schritt).
- Optik: `shader.js` kopiert, `flakgrafik.js` als gekürzte Kopie (Nutzer-Entscheidung), Effekte ×2,5 für die weite Kamera.
- Fächer: `faechergrafik.js`. Brücke: Zeilen WAFFEN und ZIEL.
- Das Zielschiff (id 2) hat in S3 keine Waffen und keine Hülle.
- Tests: 39 grün (`tests/waffen.mjs` neu).

**S4 kurz (2026-12-14):**
- Nutzer-Entscheidungen: ein Schild, der nachlädt · Duell etwa 3–4 Minuten · Schwierigkeit wählbar.
- Sim: `src/sim/schaden.js` (Schild 100 → Hülle 480, Schild lädt nach 15 s Pause mit 3/s, `welt.ende`), `src/sim/ki.js` (Anflug → Breitseite auf 3,3 km → Abdrehen unter 1,5 km; LEICHT/NORMAL/SCHWER).
- Neuer Befehl `kurs` (Kurs halten, Lenkregler aus route.js). `neustart(welt, …)` setzt dieselbe Welt zurück.
- `erstelleWelt({ gegner: 'ki' | 'ziel' | 'keiner' })`: Standard bleibt `'ziel'` für die alten Tests, das Spiel nimmt `'ki'`.
- Grafik: Schildblase blitzt bei Schildtreffern, dunkles Wrack, Explosionskette. Brücke: RUMPF, ZIEL mit Balken und KI-Lage, Tafel SIEG/NIEDERLAGE.
- Tests: 49 grün (`tests/gefecht.mjs` neu). Im Browser geprüft: Anflug, Schildblase, Explosion, Tafel, Neustart mit R.

**S4b kurz:** `drehMin` 4 °/s im Stand (blendet bis 15 m/s aus). Der Autopilot hält an und dreht auf der Stelle, wenn das Ziel nicht einmal mit 20 m/s in den Wendekreis passt (`routeDrehen`). Ein frisch gesetzter Punkt unter 200 m wird erst nach dem Hindrehen abgehakt (`routeFrisch`). Wegpunkt-Marken ∝ √Abstand, höchstens ×2,2. 52 Tests.

**S5 kurz (2026-12-15):**
- Sim: Klasse `fregatte` (`schiffstypen.js`), Waffe `turm` (360°, 3,2 km, 7 s, 2 × 5), `LAGEN` + `erstelleWelt({ lage })` in `welt.js` (Ids 2, 3, 4; Standard `duell` = S4).
  `KI_KLASSE` in `ki.js`: Die Fregatte **lauert** 2 km schräg hinter dem Heck des Ziels (außerhalb der Breitseiten-Fächer), `erstelleKi(versatz)` versetzt das Denken.
- Lehren: Querab kreisen war für die Fregatte tödlich (sie fuhr in die Breitseite) → Lauern. Die Schild-Pause der Fregatte muss auch länger als 12 s sein (sonst lädt sie zwischen zwei Breitseiten), deshalb 15 s.
- Grafik: `feindmarken.js` (rote Rauten, bildschirmfest, blenden nah aus), Explosionskette nach Schiffsgröße. Brücke: Zeile GEGNER listet alle. Knopf LAGE in `knoepfe.js`.
- Tests: 61 grün (`tests/flotte.mjs` neu).

**Testschritte S5 für den Nutzer:**
1. `npm run dev`, Knopf **LAGE** unten rechts auf **2 FREGATTEN**, dann **R**. Aus der Übersicht (Mausrad raus) die zwei roten Rauten finden.
2. Die Fregatten kommen schnell und setzen sich schräg hinter dein Heck („lauert achtern“ in der Zeile GEGNER). Hart drehen und sie in einen Fächer bringen. Ist das machbar, zu leicht oder zu schwer?
3. Eine Fregatte zerstören: kleinere Explosion, Raute weg, „zerstört“ in der Liste, Gefecht läuft weiter.
4. **LAGE: KREUZER + 2 FREGATTEN** auf LEICHT versuchen. Ist das schaffbar?
5. Wie fühlt sich die Fregatte an (Tempo, Turm, Größe)? Braucht sie ein eigenes Aussehen statt des kleineren Kreuzer-Rumpfs?

## Offen / nächste Schritte
1. Mit dem Nutzer den nächsten Schritt wählen (siehe oben). Danach wie bisher: einen kleinen Schritt bauen, Testschritte geben, auf die Abnahme warten.
2. Stellschrauben, falls das Duell nachjustiert werden soll: `huelle`/`schild` und `drehMin` in `schiffstypen.js`, `KI`/`SCHWIERIGKEIT` in `ki.js`, `drehenAb`/`drehenBis` in `ROUTE` (`route.js`).
3. Stellschrauben S5: Fregatte `huelle`/`schild` (`schiffstypen.js`), `turm` (`waffen.js`), `lauer`/`lauerWinkel` (`KI_KLASSE`, `ki.js`).

## Regeln (vom Nutzer)
- `src/sim/` ist reine Logik: 30 Hz, kein Three.js/DOM/`Math.random`/Uhrzeit. Der Wächter ist `tests/reinheit.mjs`. Alles läuft über `befehl(welt, …)` (Koop-Vorbereitung).
- Aus Schwarmfront wird **kopiert, nie verlinkt**. Schwarmfront bleibt unverändert, und im Dateikopf steht „übernommen aus Schwarmfront <Pfad>“.
- Keine Namen, Symbole oder Schiffe aus Warhammer 40K / Battlefleet Gothic.
- Am Ende jedes Schritts `Projekt.md` aktualisieren.

## Starten / Prüfen
- `cd prototyp`, dann `npm install` (einmalig), `npm run dev` (http://localhost:5182) und `npm test` (61 Sim-Tests ohne Browser).
- Hinweis für Claude: Ist der Browser-Pane verdeckt, läuft die Sim mit etwa 1 Bild/s in Zeitlupe. Das ist kein Fehler. Zum Prüfen die Sim per `await import('/src/sim/welt.js')` mit `schritt(__flottenbund.welt)` vorspulen.
