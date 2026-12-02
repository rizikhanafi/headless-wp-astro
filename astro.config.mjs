import { defineConfig } from 'astro/config';

// Static output: content is fetched from WordPress at build time.
// Rebuild (or trigger a deploy hook) when content changes in WordPress.
export default defineConfig({
  site: process.env.SITE_URL || 'https://example.com',
  output: 'static',
  devToolbar: { enabled: false },
  build: { format: 'directory' },
});
