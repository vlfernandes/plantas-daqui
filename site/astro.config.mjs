import { defineConfig } from 'astro/config';

export default defineConfig({
  output: 'static',
  site: process.env.SITE_URL || undefined,
  // CSS sempre em arquivo: 35 mil páginas do catálogo não repetem estilo inline
  build: { inlineStylesheets: 'never' },
  base: process.env.BASE_PATH || '/',
});
