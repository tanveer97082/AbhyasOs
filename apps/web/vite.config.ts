import { defineConfig } from 'vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WEB_ROOT = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(WEB_ROOT, '..', '..');

export default defineConfig({
  root: WEB_ROOT,
  base: './',
  publicDir: 'public',
  resolve: {
    alias: {
      '@shared': path.join(REPO_ROOT, 'packages', 'shared'),
      '@content-client': path.join(REPO_ROOT, 'packages', 'content-client'),
      '@web': path.join(REPO_ROOT, 'apps', 'web', 'src'),
    },
  },
  server: {
    port: 3000,
    host: '0.0.0.0',
  },
  build: {
    target: 'es2020',
    outDir: 'dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/firebase') || id.includes('node_modules/@firebase')) {
            return 'vendor-firebase';
          }
          if (id.includes('node_modules/d3')) {
            return 'vendor-d3';
          }
        },
      },
    },
  },
});
