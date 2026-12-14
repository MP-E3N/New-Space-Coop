# HANDOFF — Flottenbund (Arbeitstitel)

Einstieg für die nächste Sitzung. Ausführlich: `Projekt.md` (Stand, Steuerung, Aufbau), Fahrplan: `PROMPT-Prototyp.md`.
Repository: https://github.com/MP-E3N/New-Space-Coop

## Hier stehen geblieben (2026-12-14)
- Browser-Prototyp in `prototyp/` (Three.js + Vite, Port 5182). Er testet das Grundgefühl, bevor in Unreal gebaut wird.
- Arbeitsweise: **immer nur ein Schritt**, dann Testschritte geben und auf das OK des Nutzers warten.

| Schritt | Inhalt | Stand |
|---|---|---|
| S1 | Schiff fahren (Schubstufen, Ruder, Trägheit, Kamera) | **abgenommen** |
| S2 | Wegpunkte, Autopilot mit Kurventempo und Vorplanen, Schwarmfront-Kamera | **abgenommen** (2026-12-14) |
| S3 | Breitseiten + Bugwaffe, Feuer automatisch, stehendes Zielschiff, Schwarmfront-Optik | **abgenommen** (2026-12-14) |
| S4 | Ein KI-Gegner, Schilde/Hülle, Zerstörung, Neustart | offen |

**S3 kurz:**
- Feuer: Alles automatisch (Nutzer-Entscheidung).
- Sim: `src/sim/waffen.js` (Zielwahl mit Vorhalt, Salven, Geschosse, Treffer, Ereignisse je Schritt).
- Optik: `shader.js` kopiert, `flakgrafik.js` als gekürzte Kopie (Nutzer-Entscheidung), Effekte ×2,5 für die weite Kamera.
- Fächer: `faechergrafik.js`. Brücke: Zeilen WAFFEN und ZIEL.
- Das Zielschiff (id 2) hat in S3 keine Waffen und keine Hülle.
- Tests: 39 grün (`tests/waffen.mjs` neu).

## Offen / nächste Schritte
1. S3 ist abgenommen. Als Nächstes kommt S4 (vorher kurz mit dem Nutzer abstimmen).
2. Dann S4: Das Zielschiff wird zum KI-Gegner.
   - Gleiche Physik und Waffen. Gegner geben über `erstelleWaffen` zurück; in `welt.js` ist `z.waffen = []` zu entfernen.
   - Schilde und Hülle laufen über `schadenErhalten`. Zerstörung mit `explosion()` in `flakgrafik.js`, dazu eine Neustart-Taste.
   - Einfache KI: Abstand halten, Breitseite zum Spieler drehen, feuern.

## Regeln (vom Nutzer)
- `src/sim/` ist reine Logik: 30 Hz, kein Three.js/DOM/`Math.random`/Uhrzeit. Der Wächter ist `tests/reinheit.mjs`. Alles läuft über `befehl(welt, …)` (Koop-Vorbereitung).
- Aus Schwarmfront wird **kopiert, nie verlinkt**. Schwarmfront bleibt unverändert, und im Dateikopf steht „übernommen aus Schwarmfront <Pfad>“.
- Keine Namen, Symbole oder Schiffe aus Warhammer 40K / Battlefleet Gothic.
- Am Ende jedes Schritts `Projekt.md` aktualisieren.

## Starten / Prüfen
- `cd prototyp`, dann `npm install` (einmalig), `npm run dev` (http://localhost:5182) und `npm test` (39 Sim-Tests ohne Browser).
- Hinweis für Claude: Ist der Browser-Pane verdeckt, läuft die Sim mit etwa 1 Bild/s in Zeitlupe. Das ist kein Fehler. Zum Prüfen die Sim per `await import('/src/sim/welt.js')` mit `schritt(__flottenbund.welt)` vorspulen.
