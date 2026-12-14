# HANDOFF — Flottenbund (Arbeitstitel)

Einstieg für die nächste Sitzung. Ausführlich: `Projekt.md` (Stand, Steuerung, Aufbau), Fahrplan: `PROMPT-Prototyp.md`.
Repository: https://github.com/MP-E3N/New-Space-Coop

## Hier stehen geblieben (2026-12-14, abends)
- **Der Fahrplan S1–S4 ist komplett abgenommen und gepusht** (letzter Commit 0f02cb2, 52 Tests grün). Nichts ist offen oder uncommittet.
- **Nächste Sitzung:** Erst mit dem Nutzer klären, wie es weitergeht. Zur Wahl stehen: mehr KI-Gegner (2–3 Schiffe), eine Koop-Probe im Browser (zwei Spieler, je ein Schiff) oder der Wechsel zu Unreal (M0: Unreal + Visual Studio installieren, etwa 100–150 GB).
- Browser-Prototyp in `prototyp/` (Three.js + Vite, Port 5182). Er testet das Grundgefühl, bevor in Unreal gebaut wird.
- Arbeitsweise: **immer nur ein Schritt**, dann Testschritte geben und auf das OK des Nutzers warten.

| Schritt | Inhalt | Stand |
|---|---|---|
| S1 | Schiff fahren (Schubstufen, Ruder, Trägheit, Kamera) | **abgenommen** |
| S2 | Wegpunkte, Autopilot mit Kurventempo und Vorplanen, Schwarmfront-Kamera | **abgenommen** (2026-12-14) |
| S3 | Breitseiten + Bugwaffe, Feuer automatisch, stehendes Zielschiff, Schwarmfront-Optik | **abgenommen** (2026-12-14) |
| S4 | KI-Gegner, Schild/Hülle, Zerstörung, Neustart, Schwierigkeit | **abgenommen** (2026-12-14), gepusht 726dcb0 |
| S4b | Nutzer-Anmerkungen: Drehen auf der Stelle, nahe Wegpunkte, kleinere Marken | **abgenommen** (2026-12-14), gepusht 0f02cb2 |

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

## Offen / nächste Schritte
1. Mit dem Nutzer den nächsten Schritt wählen (siehe oben). Danach wie bisher: einen kleinen Schritt bauen, Testschritte geben, auf die Abnahme warten.
2. Stellschrauben, falls das Duell nachjustiert werden soll: `huelle`/`schild` und `drehMin` in `schiffstypen.js`, `KI`/`SCHWIERIGKEIT` in `ki.js`, `drehenAb`/`drehenBis` in `ROUTE` (`route.js`).
3. Rückfragen vorab, falls mehr Gegner kommen: Sollen die KI-Schiffe zusammenarbeiten (Formation, Ziel bündeln) oder einzeln kämpfen? Gleiche Schiffsklasse oder eine zweite, kleinere?

## Regeln (vom Nutzer)
- `src/sim/` ist reine Logik: 30 Hz, kein Three.js/DOM/`Math.random`/Uhrzeit. Der Wächter ist `tests/reinheit.mjs`. Alles läuft über `befehl(welt, …)` (Koop-Vorbereitung).
- Aus Schwarmfront wird **kopiert, nie verlinkt**. Schwarmfront bleibt unverändert, und im Dateikopf steht „übernommen aus Schwarmfront <Pfad>“.
- Keine Namen, Symbole oder Schiffe aus Warhammer 40K / Battlefleet Gothic.
- Am Ende jedes Schritts `Projekt.md` aktualisieren.

## Starten / Prüfen
- `cd prototyp`, dann `npm install` (einmalig), `npm run dev` (http://localhost:5182) und `npm test` (52 Sim-Tests ohne Browser).
- Hinweis für Claude: Ist der Browser-Pane verdeckt, läuft die Sim mit etwa 1 Bild/s in Zeitlupe. Das ist kein Fehler. Zum Prüfen die Sim per `await import('/src/sim/welt.js')` mit `schritt(__flottenbund.welt)` vorspulen.
