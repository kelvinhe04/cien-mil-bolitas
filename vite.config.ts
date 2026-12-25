import { defineConfig } from 'vite';

export default defineConfig({
  // Rutas relativas: funciona igual en local y en kelvinhe04.github.io/cien-mil-bolitas/
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
});
