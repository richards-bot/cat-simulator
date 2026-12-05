import { defineConfig } from 'vite';

export default defineConfig({
  // Relative asset paths so the built game works from any folder on a static host.
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 800 },
  server: { host: true },
});
