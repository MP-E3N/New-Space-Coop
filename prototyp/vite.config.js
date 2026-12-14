// ZWECK: Vite-Einstellungen des Flottenbund-Prototyps (eine Seite, Port 5182).
import { defineConfig } from 'vite';

export default defineConfig({
  server: { port: 5182, strictPort: true },
});
