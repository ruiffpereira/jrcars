import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Altere para o domínio real do cliente antes de publicar.
export default defineConfig({
  site: 'https://jrcars.rufvision.com',
  integrations: [sitemap()],
  compressHTML: true,
  // O Astro 5+ mete no HTML os scripts pequenos; assim ficam sempre em ficheiro (CSP sem 'unsafe-inline').
  vite: { build: { assetsInlineLimit: 0 } },
});
