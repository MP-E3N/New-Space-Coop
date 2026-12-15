# HANDOFF — Flottenbund (Arbeitstitel)

Einstieg für die nächste Sitzung. Ausführlich: `Projekt.md` (Stand, Steuerung, Aufbau), Fahrplan: `PROMPT-Prototyp.md`.
Repository: https://github.com/MP-E3N/New-Space-Coop

## Hier stehen geblieben (2026-12-15, später)
- **S6 Zielsystem, Türme, Raketen ist abgenommen (2026-12-15, „passt“) und gepusht.** 70 Tests grün. Nichts ist offen oder uncommittet.
- Nutzer-Entscheidungen S6: Klick + Tab · Ziel bevorzugt · Raketen gelenkt mit Vorrat · alle Kreuzer mit Türmen und Raketen, Türme mit Raketenabwehr.
- **Nächste Sitzung:** Mit dem Nutzer den nächsten Schritt wählen, z. B. Koop-Probe im Browser oder Wechsel zu Unreal (M0, etwa 100–150 GB).
- Browser-Prototyp in `prototyp/` (Three.js + Vite, Port 5182). Arbeitsweise: **immer nur ein Schritt**, dann Testschritte geben und auf das OK warten.

| Schritt | Inhalt | Stand |
|---|---|---|
| S1 | Schiff fahren (Schubstufen, Ruder, Trägheit, Kamera) | **abgenommen** |
| S2 | Wegpunkte, Autopilot mit Kurventempo und Vorplanen, Schwarmfront-Kamera | **abgenommen** (2026-12-14) |
| S3 | Breitseiten + Bugwaffe, Feuer automatisch, stehendes Zielschiff, Schwarmfront-Optik | **abgenommen** (2026-12-14) |
| S4 | KI-Gegner, Schild/Hülle, Zerstörung, Neustart, Schwierigkeit | **abgenommen** (2026-12-14), gepusht 726dcb0 |
| S4b | Nutzer-Anmerkungen: Drehen auf der Stelle, nahe Wegpunkte, kleinere Marken | **abgenommen** (2026-12-14), gepusht 0f02cb2 |
| S5 | Mehrere Gegner (einzeln), Fregatte mit Rundum-Turm + Lauer-KI, Knopf LAGE, Feindmarken | **abgenommen** (2026-12-15), gepusht 8c62f4d |
| S6 | Zielsystem (Klick/Tab/X), Decktürme + Raketenabwehr, gelenkte Raketen (F), KI nutzt beides | **abgenommen** (2026-12-15), gepusht |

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

**S6 kurz (2026-12-15):**
- Sim: Befehle `ziel`/`rakete` (`welt.js`), `s.zielId`, `s.raketen`, `welt.raketen`; `raketen.js` neu; `waffen.js`: `deckturm`, `ABWEHR` (2 km, 20 m, 8 %), `BEWAFFNUNG` exportiert, `treffAnteil` exportiert. `welt.ereignisse` wird jetzt am Anfang von `schritt()` geleert (+ `raketenStarts`, `abgefangen`).
- Lehren: Der Fregatten-Turm auf dem Kreuzer machte die Fregatten harmlos → schwacher Deckturm mit 1,9 km (kürzer als ihr Lauerabstand von 2 km). Reine Geometrie-Abwehr traf genau anfliegende Raketen zu 100 % → 8 % Wahrscheinlichkeit je nahem Vorbeiflug.
- Grafik: `raketengrafik.js` (Schwarmfront-Kopie), Drehtürme, Zielrahmen + Linie, Startrauch/Abfang-Puff in `flakgrafik.js`, Fächer ohne Türme. Brücke: TÜRME ×2, Zeile RAKETEN, GEGNER anklickbar.
- Tests: 70 grün (`tests/abwehr.mjs` neu; `tests/waffen.mjs` filtert die Türme heraus, `flotte.mjs` unverändert grün).

**Testschritte S6 (erledigt):**
1. LAGE DUELL, R. Mit **Tab** das Ziel wählen: Raute bernstein, drehender Rahmen, gestrichelte Linie, „◆ ZIEL“ in GEGNER. **X** oder Klick ins Leere wählt ab, **Linksklick** auf den Gegner wählt wieder.
2. **F**: Rakete startet mit Rauch, Zeile RAKETEN zählt herunter (8 Kästchen). Zwei kurz nacheinander (4 s Pause) kommen öfter durch die Abwehr.
3. Der KI-Kreuzer schießt ab etwa 7 km auch Raketen: Warnung „⚠ RAKETE IM ANFLUG“, deine Türme drehen sich hin (TÜRME: ABWEHR), etwa die Hälfte wird abgefangen.
4. LAGE 2 FREGATTEN: Kommen dir die Fregatten jetzt mit Raketen und Türmen leichter vor? Zu leicht?
5. Fühlt sich die Rakete richtig an (Tempo, Schaden, Vorrat 8)? Ist die Abwehr zu stark oder zu schwach?

**Testschritte S5 (erledigt):**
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
- `cd prototyp`, dann `npm install` (einmalig), `npm run dev` (http://localhost:5182) und `npm test` (70 Sim-Tests ohne Browser).
- Hinweis für Claude: Ist der Browser-Pane verdeckt, läuft die Sim mit etwa 1 Bild/s in Zeitlupe. Das ist kein Fehler. Zum Prüfen die Sim per `await import('/src/sim/welt.js')` mit `schritt(__flottenbund.welt)` vorspulen.
