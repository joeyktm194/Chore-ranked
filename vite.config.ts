import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import fs from 'node:fs';

const demo = !!process.env.VITE_DEMO;

/** Demo-build: één los HTML-bestand zonder manifest, service worker of losse iconen. */
function demoHtml(): Plugin {
  const icon = 'data:image/svg+xml;base64,' + fs.readFileSync('public/icon.svg').toString('base64');
  return {
    name: 'demo-html',
    transformIndexHtml(html) {
      return html
        .replace(/\s*<link rel="(manifest|apple-touch-icon)"[^>]*>/g, '')
        .replace(/<link rel="icon"[^>]*>/, `<link rel="icon" href="${icon}" type="image/svg+xml" />`)
        .replace(
          '</title>',
          '</title>\n    <meta name="claude:search" content="Demo van een webapp die huishoudtaken een ranked game maakt. Je doet taken, eventueel met stopwatch, verdient punten en klimt van Brons naar Diamant. Een ranglijst en records per taak zetten je tegenover een tegenstander. Donkerblauw met metaalkleurige rank-emblemen." />'
        );
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), ...(demo ? [demoHtml(), viteSingleFile()] : [])],
  publicDir: demo ? false : 'public',
  build: demo ? { outDir: 'dist-demo', assetsInlineLimit: 100_000_000 } : undefined,
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:3000' },
  },
});
