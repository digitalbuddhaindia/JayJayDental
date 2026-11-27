import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://jayjaysdental.com',
  trailingSlash: 'always',
  // ponytail: Elementor markup is ported verbatim; don't let the compressor touch it
  compressHTML: false,
});
