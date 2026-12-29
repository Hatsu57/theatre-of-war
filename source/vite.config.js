import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import threePatch from './scripts/three-patch.mjs';

// Vendor code is split by package so the browser downloads the pieces in parallel and keeps them
// cached across releases of the app code. The tree generator ships ~4 MB of bark and leaf textures
// inside its module: it gets a chunk of its own instead of weighing down the app chunk.
const VENDOR = [
  ['eztree', /node_modules\/@dgreenheck\/ez-tree\//],
  ['three', /node_modules\/three\//],
  ['r3f', /node_modules\/(@react-three|three-stdlib|postprocessing|maath|camera-controls|troika-[a-z-]+|zustand|its-fine|suspend-react)\//],
  ['anim', /node_modules\/(gsap|framer-motion|motion-dom|motion-utils)\//],
  ['react', /node_modules\/(react|react-dom|scheduler)\//],
];

export default defineConfig({
  plugins: [threePatch(), react()],
  optimizeDeps: { exclude: ["three"] },
  build: {
    chunkSizeWarningLimit: 4500,
    rollupOptions: {
      output: {
        manualChunks(id) {
          for (const [name, re] of VENDOR) if (re.test(id)) return name;
          return undefined;
        },
      },
    },
  },
});
