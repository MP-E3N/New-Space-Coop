// ZWECK: Wächter für die Trennung von Spiellogik und Grafik. src/sim/ darf kein Three.js, kein DOM, kein Math.random,
//        keine Uhrzeit und nichts aus src/grafik/ oder src/oberflaeche/ benutzen.
// START: npm test (oder: node tests/reinheit.mjs)

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ORDNER = join(import.meta.dirname, '..', 'src', 'sim');
const VERBOTEN = [
  [/from\s+['"]three/, 'Three.js'],
  [/Math\.random/, 'Math.random'],
  [/\b(document|window|localStorage|requestAnimationFrame)\b/, 'Browser/DOM'],
  [/performance\.now|Date\.now|new Date\b/, 'Uhrzeit'],
  [/from\s+['"][^'"]*(grafik|oberflaeche)\//, 'Import aus Grafik/Oberfläche'],
];

function dateien(ordner) {
  return readdirSync(ordner, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? dateien(join(ordner, e.name)) : e.name.endsWith('.js') ? [join(ordner, e.name)] : []);
}

console.log('Reinheit von src/sim/');
let fehler = 0;
for (const datei of dateien(ORDNER)) {
  // Kommentare entfernen, damit Erklärungen wie „ohne Math.random“ nicht anschlagen
  const text = readFileSync(datei, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  for (const [muster, was] of VERBOTEN) {
    if (muster.test(text)) { fehler++; console.log('  FEHLER', datei, 'benutzt', was); }
  }
}
if (fehler) process.exit(1);
console.log('  ok   keine verbotenen Abhängigkeiten');
