import { defineConfig } from 'astro/config';

export default defineConfig({
  output: 'static',
  site: process.env.SITE_URL || undefined,
  // CSS sempre em arquivo: 35 mil páginas do catálogo não repetem estilo inline
  build: { inlineStylesheets: 'never' },
  // Scripts pequenos (cabeçalho) também em arquivo, pelo mesmo motivo: ~1 KB × 35 mil páginas
  vite: { build: { assetsInlineLimit: 0 } },
  base: process.env.BASE_PATH || '/',
});
