import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Sitio 100 % estático: Cloudflare sirve la carpeta dist/ (ver wrangler.jsonc).
export default defineConfig({
  site: 'https://helioswebs.site',
  output: 'static',
  trailingSlash: 'never',
  build: { format: 'file' },
  integrations: [sitemap()],
  devToolbar: { enabled: false },
});
