Arbeite im Ordner C:\Users\maria\Documents\Projekte\Flottenbund.
Lies zuerst Projekt.md. Wenn etwas unklar ist, frag mich vorher.

Ziel: Ein kleiner Browser-Prototyp mit Three.js + Vite im Unterordner prototyp/
(Port 5182), um das Grundgefühl zu testen, bevor das richtige Spiel in Unreal entsteht.
Noch KEIN Koop, KEINE schönen Modelle – Platzhalter-Formen reichen.

Grundregel von Anfang an: Spiellogik und Grafik strikt trennen.
- src/sim/: reine Spiellogik (Schiffe, Bewegung, Waffen, Schaden, KI) in festem Takt
  (z. B. 30 Hz), ohne Three.js, ohne Zufall aus Math.random (eigener Seed-Zufall).
- src/grafik/: liest nur den Zustand der Sim und zeichnet ihn.
- So kann später Koop (ein Gastgeber rechnet, andere bekommen den Zustand) eingebaut werden.

Aus meinem Spiel Schwarmfront übernehmen (C:\Users\maria\Documents\Projekte\Schwarmfront) –
das ist schon gut ausgefeilt, also direkt verwenden statt neu erfinden:
- Retro-Bildrauschen: src/gefecht/rauschen.js + der #rauschen-Teil aus src/gefecht/gefecht.css
  → von Anfang an (ab S1) eingebaut, mit An/Aus-Knopf und Stärke-Regler wie dort.
- Waffen- und Explosions-Optik: src/grafik/waffen/shader.js (Leuchtspur, Glühen, Rauch)
  und flakgrafik.js (Mündungsblitz, Detonation, Rauchwolken, große Explosion),
  dazu raketengrafik.js, falls Raketen vorkommen → ab S3 für Geschosse, Treffer und Explosionen.
Regeln dafür:
- KOPIEREN, nicht verlinken. Schwarmfront selbst bleibt unverändert.
- Nur die Optik übernehmen; Abhängigkeiten an Schwarmfronts Sim (z. B. flak-Objekte)
  durch kleine Anpassungen an die eigene Sim ersetzen.
- Im Dateikopf jeder kopierten Datei vermerken: „übernommen aus Schwarmfront <Pfad>“.
- Wenn das Übernehmen einer Datei unverhältnismäßig aufwendig wird: mir kurz sagen, bevor du umbaust.

Fahrplan – immer nur einen Schritt bauen, dann mir Testschritte geben und auf mein OK warten:

S1 – Schiff fahren
  Ein Schiff (Platzhalter, länglich) auf einer flachen Schlachtkarte mit Sternenhintergrund.
  Steuerung über Schub-Stufen (Stopp/langsam/halb/voll) und Ruder links/rechts.
  Trägheit: beschleunigt und bremst langsam, weiter Wendekreis.
  Kamera: von schräg oben, zoombar, folgt dem Schiff.
  Fertig, wenn: Ich eine weite Kurve fahre und das Schiff sich schwer anfühlt.

S2 – Wegpunkte
  Rechtsklick auf die Karte setzt einen Wegpunkt, Umschalt+Rechtsklick hängt weitere an.
  Das Schiff fährt die Route mit seiner Trägheit ab (schneidet Kurven, kein Ruckeln).
  Route und Wegpunkte sind auf der Karte sichtbar.
  Fertig, wenn: Ich eine Route aus 3–4 Punkten setze und das Schiff sie sauber abfährt.

S3 – Waffen
  Breitseiten links und rechts (Feuerwinkel als Fächer sichtbar), Bugwaffe nach vorn.
  Nachladezeit je Waffe, Anzeige ob geladen. Feuern automatisch auf Ziele im Winkel
  oder per Taste (bitte vorschlagen, was sich besser anfühlt).
  Geschosse, Treffer und Explosionen mit der übernommenen Schwarmfront-Optik.
  Fertig, wenn: Ich ein unbewegliches Ziel beschieße und Treffer sehe.

S4 – Ein KI-Gegner
  Ein Gegnerschiff mit derselben Physik und denselben Waffen.
  Einfache KI: auf Abstand gehen, Breitseite zudrehen, feuern.
  Schaden: Schilde, Rumpfpunkte, Zerstörung mit Effekt. Neustart-Taste.
  Fertig, wenn: Ich ein Duell gewinnen oder verlieren kann und es Spaß macht.

Außerdem:
- npm test: ein paar Tests der Sim ohne Browser (z. B. Wendekreis, Wegpunkt erreicht,
  Treffer im Feuerwinkel).
- Eigene Welt: keine Namen, Symbole oder Schiffe aus Warhammer 40K / Battlefleet Gothic
  (siehe Abgrenzung in Projekt.md).
- Am Ende jedes Schritts: Projekt.md aktualisieren (Stand, Starten, Steuerung, Aufbau).

Fang mit S1 an.
