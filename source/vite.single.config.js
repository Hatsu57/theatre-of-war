// Build config for a single self-contained HTML file (used by `npm run build:single`).
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import threePatch from './scripts/three-patch.mjs';

export default defineConfig({
  plugins: [threePatch(), react()],
  define: { __TOW_BUILD__: JSON.stringify(new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC') },
  build: {
    outDir: 'dist-single',
    copyPublicDir: false, // data/ and media/ are copied by scripts/build-folder.mjs
    assetsInlineLimit: 100000000,
    cssCodeSplit: false,
    chunkSizeWarningLimit: 10000,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});
