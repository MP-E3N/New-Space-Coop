# HANDOFF — Flottenbund (Arbeitstitel)

Einstieg für die nächste Sitzung. Ausführlich: `Projekt.md` (Stand, Steuerung, Aufbau), Fahrplan: `PROMPT-Prototyp.md`.
Repository: https://github.com/MP-E3N/New-Space-Coop

## Hier stehen geblieben (2026-12-14)
- Browser-Prototyp in `prototyp/` (Three.js + Vite, Port 5182). Er testet das Grundgefühl, bevor in Unreal gebaut wird.
- Arbeitsweise: **immer nur ein Schritt**, dann Testschritte geben und auf das OK des Nutzers warten.

| Schritt | Inhalt | Stand |
|---|---|---|
| S1 | Schiff fahren (Schubstufen, Ruder, Trägheit, Kamera) | **abgenommen** |
| S2 | Wegpunkte (Rechtsklick, Umschalt + Rechtsklick hängt an), Autopilot | gebaut + zweimal nachgebessert, **Nutzer-OK offen** |
| S3 | Breitseiten + Bugwaffe mit Schwarmfront-Optik | offen |
| S4 | Ein KI-Gegner, Schilde/Hülle, Zerstörung, Neustart | offen |

**Letzte Runde (S2b/S2c), noch vom Nutzer zu bestätigen:**
- Angehängte Punkte werden nicht mehr übersprungen.
- Der Autopilot drosselt selbst vor Kurven (nie unter 20 m/s) und gibt danach wieder Gas. Die Schubstufe ist das Reisetempo.
- Die Kurve wird vorgeplant: Das Schiff lenkt 450–1200 m vor dem Punkt ein (Ruderlegepunkt + 3,5 s Ruderverzug).
- Neue Kamera, aus Schwarmfront kopiert (`src/grafik/schwarmkamera.js`). C schaltet Verfolger / Übersicht / Frei. Der Modus „Norden oben“ ist dadurch weggefallen.

## Offen / nächste Schritte
1. Nutzer fragen, ob S2 so passt (Testschritte stehen in der letzten Antwort und in `Projekt.md`).
2. Dann S3. **Vorher ansprechen:**
   - Auto-Feuer auf Ziele im Schusswinkel oder Feuer per Taste? Einen Vorschlag machen.
   - Schwarmfronts `flakgrafik.js` (1219 Zeilen) hängt an deren Sim (LAFETTEN, `flak.js`, `bauteile.js`, `weltraum.js`). Der Umbau ist größer, deshalb dem Nutzer vorher kurz Bescheid geben.

## Regeln (vom Nutzer)
- `src/sim/` ist reine Logik: 30 Hz, kein Three.js/DOM/`Math.random`/Uhrzeit. Der Wächter ist `tests/reinheit.mjs`. Alles läuft über `befehl(welt, …)` (Koop-Vorbereitung).
- Aus Schwarmfront wird **kopiert, nie verlinkt**. Schwarmfront bleibt unverändert, und im Dateikopf steht „übernommen aus Schwarmfront <Pfad>“.
- Keine Namen, Symbole oder Schiffe aus Warhammer 40K / Battlefleet Gothic.
- Am Ende jedes Schritts `Projekt.md` aktualisieren.

## Starten / Prüfen
- `cd prototyp`, dann `npm install` (einmalig), `npm run dev` (http://localhost:5182) und `npm test` (29 Sim-Tests ohne Browser).
- Hinweis für Claude: Ist der Browser-Pane verdeckt, läuft die Sim mit etwa 1 Bild/s in Zeitlupe. Das ist kein Fehler. Zum Prüfen die Sim per `await import('/src/sim/welt.js')` mit `schritt(__flottenbund.welt)` vorspulen.
