import { defineConfig } from 'vite';
import fs from 'node:fs';
export default defineConfig({
  base: process.env.BASE_PATH || '/',
  build: { target: 'es2022', chunkSizeWarningLimit: 700 },
  // GitHub Pages serves 404.html for unknown paths, so /l/3 and /wall open the app directly.
  plugins: [{ name: 'spa-404', closeBundle() { if (fs.existsSync('dist/index.html')) fs.copyFileSync('dist/index.html', 'dist/404.html'); } }],
});
