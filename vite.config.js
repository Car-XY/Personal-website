import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Both pages start with the same loading screen.
const loader = { name: 'loading-screen', transformIndexHtml: { order: 'pre', handler: html => html.replace(/<!--loader (.+?)-->/, (_, link) => readFileSync(resolve(import.meta.dirname, 'src/loader.html'), 'utf8').replace(/LINK$/m, link)) } };

export default defineConfig({
  plugins: [react(), loader],
  build: {
    chunkSizeWarningLimit: 650,
    rollupOptions: {
      input: { main: resolve(import.meta.dirname, 'index.html'), portfolio: resolve(import.meta.dirname, 'portfolio/index.html') },
      output: { manualChunks: { three: ['three'], react: ['react', 'react-dom'] } },
    },
  },
});
