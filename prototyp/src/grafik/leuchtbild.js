// ZWECK: Eine weiche, runde Leucht-Textur (heller Kern, weicher Rand) für Sterne, Nebel und Triebwerksglühen.
// LIEFERT: leuchtTextur() → THREE.CanvasTexture (einmal gebaut, danach geteilt)

import * as THREE from 'three';

let textur = null;

export function leuchtTextur() {
  if (textur) return textur;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const verlauf = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  verlauf.addColorStop(0, 'rgba(255,255,255,1)');
  verlauf.addColorStop(0.25, 'rgba(255,255,255,0.75)');
  verlauf.addColorStop(0.6, 'rgba(255,255,255,0.18)');
  verlauf.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = verlauf;
  g.fillRect(0, 0, 64, 64);
  textur = new THREE.CanvasTexture(c);
  textur.colorSpace = THREE.SRGBColorSpace;
  return textur;
}
